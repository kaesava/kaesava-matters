import { and, eq, isNull } from "drizzle-orm";
import { tmTimeEntries, type DbOrTx } from "@kaesava/db/rings/tradie-matters";
import type {
  DeleteTimeEntryInputType,
  LogManualTimeEntryInputType,
  UpdateTimeEntryInputType,
} from "./schemas.js";

export interface TimeEntryActor {
  tenantId: string;
  appId: string;
  userId: string;
  role: string | null;
}

function computeDurationMinutes(startedAt: Date, endedAt: Date, breakMinutes: number): number {
  const diffMs = endedAt.getTime() - startedAt.getTime();
  if (diffMs <= 0) {
    throw new Error("End time must be after start time");
  }
  const grossMinutes = Math.round(diffMs / 60_000);
  return Math.max(0, grossMinutes - breakMinutes);
}

function isOwnerOrAdmin(role: string | null): boolean {
  const upper = (role ?? "").toUpperCase();
  return upper === "OWNER" || upper === "ADMIN";
}

export async function logManualTimeEntryCommand(
  db: DbOrTx,
  actor: TimeEntryActor,
  input: LogManualTimeEntryInputType
) {
  const startedAt = new Date(input.startedAt);
  const endedAt = new Date(input.endedAt);
  const durationMinutes = computeDurationMinutes(startedAt, endedAt, input.breakMinutes);

  const [created] = await db
    .insert(tmTimeEntries)
    .values({
      tenantId: actor.tenantId,
      appId: actor.appId,
      jobId: input.jobId,
      visitId: input.visitId ?? null,
      userId: actor.userId,
      startedAt,
      endedAt,
      durationMinutes,
      breakMinutes: input.breakMinutes,
      isBillable: input.isBillable,
      notes: input.notes ?? null,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    })
    .returning();

  return created;
}

export async function updateTimeEntryCommand(
  db: DbOrTx,
  actor: TimeEntryActor,
  input: UpdateTimeEntryInputType
) {
  const [existing] = await db
    .select()
    .from(tmTimeEntries)
    .where(
      and(
        eq(tmTimeEntries.id, input.id),
        eq(tmTimeEntries.tenantId, actor.tenantId),
        eq(tmTimeEntries.appId, actor.appId),
        isNull(tmTimeEntries.archivedAt)
      )
    )
    .limit(1);

  if (!existing) throw new Error("Time entry not found");
  if ((existing.approvalStatus === "APPROVED" || existing.invoicedInInvoiceId) && !isOwnerOrAdmin(actor.role)) {
    throw new Error("Approved or invoiced time entries cannot be edited");
  }

  const startedAt = new Date(input.startedAt);
  const endedAt = new Date(input.endedAt);
  const durationMinutes = computeDurationMinutes(startedAt, endedAt, input.breakMinutes);

  const [updated] = await db
    .update(tmTimeEntries)
    .set({
      startedAt,
      endedAt,
      durationMinutes,
      breakMinutes: input.breakMinutes,
      isBillable: input.isBillable,
      notes: input.notes ?? null,
      updatedBy: actor.userId,
      updatedAt: new Date(),
    })
    .where(eq(tmTimeEntries.id, existing.id))
    .returning();

  return updated;
}

export async function deleteTimeEntryCommand(
  db: DbOrTx,
  actor: TimeEntryActor,
  input: DeleteTimeEntryInputType
) {
  const [existing] = await db
    .select()
    .from(tmTimeEntries)
    .where(
      and(
        eq(tmTimeEntries.id, input.id),
        eq(tmTimeEntries.tenantId, actor.tenantId),
        eq(tmTimeEntries.appId, actor.appId),
        isNull(tmTimeEntries.archivedAt)
      )
    )
    .limit(1);

  if (!existing) throw new Error("Time entry not found");
  if ((existing.approvalStatus === "APPROVED" || existing.invoicedInInvoiceId) && !isOwnerOrAdmin(actor.role)) {
    throw new Error("Approved or invoiced time entries cannot be deleted");
  }

  await db
    .update(tmTimeEntries)
    .set({ archivedAt: new Date(), updatedBy: actor.userId, updatedAt: new Date() })
    .where(eq(tmTimeEntries.id, existing.id));

  return { id: existing.id, archived: true };
}
