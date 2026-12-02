import { and, eq, isNull } from "drizzle-orm";
import {
  fileNotes,
  tmJobAttachments,
  tmJobs,
  tmMaterialUsages,
  tmVariations,
  catalogItems,
  type DbOrTx,
} from "@kaesava/db/rings/tradie-matters";
import type { AttachJobPhotoInputType, LogMaterialUsageInputType, UpdateMaterialUsageInputType } from "./schemas.js";
import type { FieldActor } from "./timers.js";

async function assertReceiptFileNoteOwned(db: DbOrTx, tenantId: string, fileNoteId: string) {
  const [note] = await db
    .select({ id: fileNotes.id })
    .from(fileNotes)
    .where(and(eq(fileNotes.id, fileNoteId), eq(fileNotes.tenantId, tenantId), isNull(fileNotes.archivedAt)))
    .limit(1);
  if (!note) throw new Error("Receipt attachment not found.");
}

export async function reconcileJobUnbilledExtras(db: DbOrTx, tenantId: string, jobId: string, userId: string) {
  const [unbilledMat, unbilledVar] = await Promise.all([
    db
      .select({ id: tmMaterialUsages.id })
      .from(tmMaterialUsages)
      .where(and(eq(tmMaterialUsages.jobId, jobId), eq(tmMaterialUsages.tenantId, tenantId), eq(tmMaterialUsages.isBillable, true), isNull(tmMaterialUsages.invoicedInInvoiceId), isNull(tmMaterialUsages.archivedAt)))
      .limit(1),
    db
      .select({ id: tmVariations.id })
      .from(tmVariations)
      .where(and(eq(tmVariations.jobId, jobId), eq(tmVariations.tenantId, tenantId), eq(tmVariations.status, "APPROVED"), isNull(tmVariations.archivedAt)))
      .limit(1),
  ]);
  const hasUnbilledExtras = unbilledMat.length > 0 || unbilledVar.length > 0;
  await db
    .update(tmJobs)
    .set({ hasUnbilledExtras, updatedAt: new Date(), updatedBy: userId })
    .where(and(eq(tmJobs.id, jobId), eq(tmJobs.tenantId, tenantId), isNull(tmJobs.archivedAt)));
}

async function resolveMaterialSnapshots(
  db: DbOrTx,
  tenantId: string,
  input: LogMaterialUsageInputType
) {
  if (!input.pricebookItemId) {
    return {
      unitCostSnapshot: input.unitCostSnapshot ?? "0.00",
      unitSellPriceExTax: input.unitSellPriceExTax ?? "0.00",
    };
  }
  const [item] = await db
    .select({
      unitCostExTax: catalogItems.unitCostExTax,
      sellPriceExTax: catalogItems.sellPriceExTax,
    })
    .from(catalogItems)
    .where(and(eq(catalogItems.id, input.pricebookItemId), eq(catalogItems.tenantId, tenantId)))
    .limit(1);

  return {
    unitCostSnapshot: input.unitCostSnapshot ?? item?.unitCostExTax ?? "0.00",
    unitSellPriceExTax: input.unitSellPriceExTax ?? item?.sellPriceExTax ?? "0.00",
  };
}

export async function logMaterialUsageCommand(
  db: DbOrTx,
  actor: FieldActor,
  input: LogMaterialUsageInputType
) {
  if (input.clientMutationId) {
    const [dup] = await db
      .select()
      .from(tmMaterialUsages)
      .where(
        and(
          eq(tmMaterialUsages.tenantId, actor.tenantId),
          eq(tmMaterialUsages.clientMutationId, input.clientMutationId)
        )
      )
      .limit(1);
    if (dup) return dup;
  }

  if (input.receiptFileNoteId) {
    await assertReceiptFileNoteOwned(db, actor.tenantId, input.receiptFileNoteId);
  }

  const snapshots = await resolveMaterialSnapshots(db, actor.tenantId, input);
  const resolvedSource =
    input.pricebookItemId && input.source === "MANUAL" ? "PRICEBOOK" : input.source;
  const now = new Date();
  const [created] = await db
    .insert(tmMaterialUsages)
    .values({
      jobId: input.jobId,
      visitId: input.visitId ?? null,
      pricebookItemId: input.pricebookItemId ?? null,
      description: input.description,
      quantity: input.quantity,
      unitCostSnapshot: snapshots.unitCostSnapshot,
      unitSellPriceExTax: snapshots.unitSellPriceExTax,
      taxCode: input.taxCode,
      isBillable: input.isBillable,
      invoicedInInvoiceId: null,
      supplierName: input.supplierName ?? null,
      receiptDate: input.receiptDate ?? null,
      receiptFileNoteId: input.receiptFileNoteId ?? null,
      source: resolvedSource,
      clientMutationId: input.clientMutationId ?? null,
      tenantId: actor.tenantId,
      appId: actor.appId,
      createdAt: now,
      createdBy: actor.userId,
      updatedAt: now,
      updatedBy: actor.userId,
    })
    .returning();

  if (input.isBillable) {
    await db
      .update(tmJobs)
      .set({ hasUnbilledExtras: true, updatedAt: now, updatedBy: actor.userId })
      .where(and(eq(tmJobs.id, input.jobId), eq(tmJobs.tenantId, actor.tenantId), isNull(tmJobs.archivedAt)));
  }
  return created;
}

export async function updateMaterialUsageCommand(
  db: DbOrTx,
  actor: FieldActor,
  input: UpdateMaterialUsageInputType,
  opts: { isTradie: boolean; canReadCostRates: boolean }
) {
  const [row] = await db
    .select()
    .from(tmMaterialUsages)
    .where(and(eq(tmMaterialUsages.id, input.id), eq(tmMaterialUsages.tenantId, actor.tenantId), eq(tmMaterialUsages.appId, actor.appId), isNull(tmMaterialUsages.archivedAt)))
    .limit(1);
  if (!row) throw new Error("Material entry not found.");
  if (row.invoicedInInvoiceId !== null) {
    throw new Error("Cannot edit a material item that has already been invoiced.");
  }
  if (opts.isTradie && row.createdBy !== actor.userId) {
    throw Object.assign(new Error("You can only edit material entries you created."), { code: "FORBIDDEN" });
  }
  if (input.receiptFileNoteId) {
    await assertReceiptFileNoteOwned(db, actor.tenantId, input.receiptFileNoteId);
  }
  const allowCostEdit = opts.canReadCostRates || row.source === "RECEIPT_OCR" || Boolean(row.receiptFileNoteId);
  const now = new Date();
  const [updated] = await db
    .update(tmMaterialUsages)
    .set({
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.quantity !== undefined ? { quantity: input.quantity } : {}),
      ...(allowCostEdit && input.unitCostSnapshot !== undefined ? { unitCostSnapshot: input.unitCostSnapshot } : {}),
      ...(input.unitSellPriceExTax !== undefined ? { unitSellPriceExTax: input.unitSellPriceExTax } : {}),
      ...(input.taxCode !== undefined ? { taxCode: input.taxCode } : {}),
      ...(input.isBillable !== undefined ? { isBillable: input.isBillable } : {}),
      ...(input.supplierName !== undefined ? { supplierName: input.supplierName } : {}),
      ...(input.receiptDate !== undefined ? { receiptDate: input.receiptDate } : {}),
      ...(input.receiptFileNoteId !== undefined ? { receiptFileNoteId: input.receiptFileNoteId } : {}),
      updatedAt: now,
      updatedBy: actor.userId,
    })
    .where(and(eq(tmMaterialUsages.id, input.id), eq(tmMaterialUsages.tenantId, actor.tenantId)))
    .returning();
  await reconcileJobUnbilledExtras(db, actor.tenantId, row.jobId, actor.userId);
  return updated;
}

export async function archiveMaterialUsageCommand(
  db: DbOrTx,
  actor: FieldActor,
  id: string,
  opts: { isTradie: boolean }
) {
  const [row] = await db
    .select()
    .from(tmMaterialUsages)
    .where(and(eq(tmMaterialUsages.id, id), eq(tmMaterialUsages.tenantId, actor.tenantId), eq(tmMaterialUsages.appId, actor.appId), isNull(tmMaterialUsages.archivedAt)))
    .limit(1);
  if (!row) throw new Error("Material entry not found.");
  if (row.invoicedInInvoiceId !== null) {
    throw new Error("Cannot archive a material item that has already been invoiced.");
  }
  if (opts.isTradie && row.createdBy !== actor.userId) {
    throw Object.assign(new Error("You can only archive material entries you created."), { code: "FORBIDDEN" });
  }
  const now = new Date();
  const [archived] = await db
    .update(tmMaterialUsages)
    .set({ archivedAt: now, updatedAt: now, updatedBy: actor.userId })
    .where(and(eq(tmMaterialUsages.id, id), eq(tmMaterialUsages.tenantId, actor.tenantId)))
    .returning();
  await reconcileJobUnbilledExtras(db, actor.tenantId, row.jobId, actor.userId);
  return archived;
}

export async function attachJobPhotoCommand(
  db: DbOrTx,
  actor: FieldActor,
  input: AttachJobPhotoInputType
) {
  const now = new Date();
  const [created] = await db
    .insert(tmJobAttachments)
    .values({
      jobId: input.jobId,
      visitId: input.visitId ?? null,
      fileNoteId: input.fileNoteId,
      photoCategory: input.photoCategory,
      visibility: input.visibility,
      caption: input.caption ?? null,
      tenantId: actor.tenantId,
      appId: actor.appId,
      createdAt: now,
      createdBy: actor.userId,
      updatedAt: now,
      updatedBy: actor.userId,
    })
    .returning();
  return created;
}
