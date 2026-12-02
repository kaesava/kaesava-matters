import { and, desc, eq, gte, gt, inArray, isNotNull, isNull, lte, lt, ne } from "drizzle-orm";
import { timeEntries, type DbOrTx } from "@kaesava/db/rings/capabilities";
import {
  assertValidTimesheetTransition,
  type CreateTimeEntryInputType,
  type ListTimeEntriesInputType,
  type UpdateTimeEntryInputType,
} from "./schemas.js";

export interface TimesheetsActor {
  tenantId: string;
  appId: string;
  userId: string;
}

export function computeDurationMinutes(startedAt: Date, endedAt: Date, breakMinutes: number): number {
  const diffMs = endedAt.getTime() - startedAt.getTime();
  if (diffMs <= 0) throw new Error("End time must be after start time.");
  return Math.max(0, Math.round(diffMs / 60_000) - breakMinutes);
}

async function hasOverlappingEntry(
  db: DbOrTx,
  actor: Pick<TimesheetsActor, "tenantId" | "appId">,
  userId: string,
  startedAt: Date,
  endedAt: Date,
  excludeId?: string
): Promise<boolean> {
  const rows = await db
    .select({ id: timeEntries.id })
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.tenantId, actor.tenantId),
        eq(timeEntries.appId, actor.appId),
        eq(timeEntries.userId, userId),
        isNull(timeEntries.archivedAt),
        isNotNull(timeEntries.endedAt),
        lt(timeEntries.startedAt, endedAt),
        gt(timeEntries.endedAt, startedAt),
        excludeId ? ne(timeEntries.id, excludeId) : undefined
      )
    )
    .limit(1);
  return rows.length > 0;
}

async function getActiveEntryOrThrow(db: DbOrTx, actor: TimesheetsActor, id: string) {
  const [existing] = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.id, id),
        eq(timeEntries.tenantId, actor.tenantId),
        eq(timeEntries.appId, actor.appId),
        isNull(timeEntries.archivedAt)
      )
    )
    .limit(1);
  if (!existing) throw new Error("Time entry not found.");
  return existing;
}

export async function listTimeEntriesQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  filters?: Partial<ListTimeEntriesInputType>
) {
  const invoicedFilter =
    filters?.invoiced === true
      ? isNotNull(timeEntries.invoicedInInvoiceId)
      : filters?.invoiced === false
        ? isNull(timeEntries.invoicedInInvoiceId)
        : undefined;
  return db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.tenantId, tenantId),
        eq(timeEntries.appId, appId),
        isNull(timeEntries.archivedAt),
        filters?.entityId ? eq(timeEntries.entityId, filters.entityId) : undefined,
        filters?.entityType ? eq(timeEntries.entityType, filters.entityType) : undefined,
        filters?.userId ? eq(timeEntries.userId, filters.userId) : undefined,
        filters?.status ? eq(timeEntries.status, filters.status) : undefined,
        filters?.isBillable !== undefined ? eq(timeEntries.isBillable, filters.isBillable) : undefined,
        invoicedFilter,
        filters?.dateFrom ? gte(timeEntries.startedAt, new Date(filters.dateFrom)) : undefined,
        filters?.dateTo ? lte(timeEntries.startedAt, new Date(filters.dateTo)) : undefined
      )
    )
    .orderBy(desc(timeEntries.startedAt))
    .offset(filters?.offset ?? 0)
    .limit(filters?.limit ?? 100);
}

export async function createTimeEntryCommand(
  db: DbOrTx,
  actor: TimesheetsActor,
  input: CreateTimeEntryInputType
) {
  const now = new Date();
  const userId = input.targetUserId ?? actor.userId;
  const startedAt = new Date(input.startedAt);
  const endedAt = input.endedAt ? new Date(input.endedAt) : null;
  const durationMinutes = endedAt
    ? computeDurationMinutes(startedAt, endedAt, input.breakMinutes ?? 0)
    : input.durationMinutes;
  const hasOverlap = endedAt
    ? await hasOverlappingEntry(db, actor, userId, startedAt, endedAt)
    : false;

  const [entry] = await db
    .insert(timeEntries)
    .values({
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      subEntityId: input.subEntityId ?? null,
      userId,
      startedAt,
      endedAt,
      durationMinutes,
      breakMinutes: input.breakMinutes ?? 0,
      isBillable: input.entityId ? input.isBillable : false,
      status: endedAt ? "LOGGED" : "RUNNING",
      hourlyCostSnapshot: input.hourlyCostSnapshot ?? "0.00",
      hourlyChargeSnapshot: input.hourlyChargeSnapshot ?? "0.00",
      clientMutationId: input.clientMutationId ?? null,
      notes: input.notes ?? null,
      metadata: input.metadata ?? null,
      tenantId: actor.tenantId,
      appId: actor.appId,
      createdAt: now,
      createdBy: actor.userId,
      updatedAt: now,
      updatedBy: actor.userId,
    })
    .returning();
  return { entry, hasOverlap };
}

export async function startTimerCommand(
  db: DbOrTx,
  actor: TimesheetsActor,
  input: {
    entityType?: string;
    entityId?: string | null;
    subEntityId?: string | null;
    isBillable?: boolean;
    notes?: string | null;
    hourlyCostSnapshot?: string;
    hourlyChargeSnapshot?: string;
  }
) {
  const [running] = await db
    .select({ id: timeEntries.id })
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.tenantId, actor.tenantId),
        eq(timeEntries.appId, actor.appId),
        eq(timeEntries.userId, actor.userId),
        eq(timeEntries.status, "RUNNING"),
        isNull(timeEntries.archivedAt)
      )
    )
    .limit(1);
  if (running) throw new Error("You already have an active running timer.");

  const { entry } = await createTimeEntryCommand(db, actor, {
    entityType: input.entityType ?? "WORK_ORDER",
    entityId: input.entityId ?? null,
    subEntityId: input.subEntityId ?? null,
    startedAt: new Date().toISOString(),
    endedAt: null,
    durationMinutes: 0,
    breakMinutes: 0,
    isBillable: input.entityId ? (input.isBillable ?? true) : false,
    hourlyCostSnapshot: input.hourlyCostSnapshot,
    hourlyChargeSnapshot: input.hourlyChargeSnapshot,
    notes: input.notes ?? null,
  });
  return entry;
}

export async function stopTimerCommand(
  db: DbOrTx,
  actor: TimesheetsActor,
  input: { id: string; breakMinutes?: number; isBillable?: boolean; notes?: string | null },
  opts?: { canStopOthers?: boolean }
) {
  const existing = await getActiveEntryOrThrow(db, actor, input.id);
  if (existing.userId !== actor.userId && !opts?.canStopOthers) {
    throw new Error("You can only stop your own running timer.");
  }
  assertValidTimesheetTransition(existing.status, "LOGGED");
  const now = new Date();
  const breakMinutes = input.breakMinutes ?? existing.breakMinutes;
  const rawMinutes = computeDurationMinutes(existing.startedAt, now, breakMinutes);
  const durationMinutes = breakMinutes === 0 ? Math.max(1, rawMinutes) : rawMinutes;
  const [updated] = await db
    .update(timeEntries)
    .set({
      endedAt: now,
      durationMinutes,
      breakMinutes,
      status: "LOGGED",
      ...(input.isBillable !== undefined ? { isBillable: input.isBillable } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      updatedAt: now,
      updatedBy: actor.userId,
    })
    .where(eq(timeEntries.id, existing.id))
    .returning();
  return updated;
}

export async function updateTimeEntryCommand(
  db: DbOrTx,
  actor: TimesheetsActor,
  input: UpdateTimeEntryInputType,
  opts?: { canForceEditInvoiced?: boolean }
) {
  const existing = await getActiveEntryOrThrow(db, actor, input.id);
  if ((existing.status === "INVOICED" || existing.invoicedInInvoiceId) && !opts?.canForceEditInvoiced) {
    throw new Error("Invoiced time entries cannot be edited.");
  }
  const startedAt = new Date(input.startedAt);
  const endedAt = new Date(input.endedAt);
  const durationMinutes = computeDurationMinutes(startedAt, endedAt, input.breakMinutes);
  const targetUserId = input.targetUserId ?? existing.userId;
  const hasOverlap = await hasOverlappingEntry(db, actor, targetUserId, startedAt, endedAt, existing.id);
  const nextStatus = existing.status === "REJECTED" ? "LOGGED" : existing.status;

  const [entry] = await db
    .update(timeEntries)
    .set({
      ...(input.entityId !== undefined ? { entityId: input.entityId } : {}),
      ...(input.subEntityId !== undefined ? { subEntityId: input.subEntityId } : {}),
      userId: targetUserId,
      startedAt,
      endedAt,
      durationMinutes,
      breakMinutes: input.breakMinutes,
      isBillable: input.isBillable,
      ...(input.hourlyCostSnapshot ? { hourlyCostSnapshot: input.hourlyCostSnapshot } : {}),
      ...(input.hourlyChargeSnapshot ? { hourlyChargeSnapshot: input.hourlyChargeSnapshot } : {}),
      notes: input.notes ?? null,
      status: nextStatus,
      ...(nextStatus === "LOGGED" ? { rejectionReason: null } : {}),
      updatedAt: new Date(),
      updatedBy: actor.userId,
    })
    .where(eq(timeEntries.id, existing.id))
    .returning();
  return { entry, hasOverlap };
}

export async function archiveTimeEntryCommand(
  db: DbOrTx,
  actor: TimesheetsActor,
  id: string,
  opts?: { canForceEditInvoiced?: boolean }
) {
  const existing = await getActiveEntryOrThrow(db, actor, id);
  if ((existing.status === "INVOICED" || existing.invoicedInInvoiceId) && !opts?.canForceEditInvoiced) {
    throw new Error("Invoiced time entries cannot be archived.");
  }
  const now = new Date();
  await db
    .update(timeEntries)
    .set({ archivedAt: now, updatedAt: now, updatedBy: actor.userId })
    .where(eq(timeEntries.id, existing.id));
  return { id: existing.id, archived: true };
}

export async function transitionTimeEntryCommand(
  db: DbOrTx,
  actor: TimesheetsActor,
  id: string,
  nextStatus: string,
  transitionGraph?: Record<string, readonly string[]>,
  rejectionReason?: string | null
) {
  const existing = await getActiveEntryOrThrow(db, actor, id);
  assertValidTimesheetTransition(existing.status, nextStatus, transitionGraph);
  const now = new Date();
  const approvalPatch =
    nextStatus === "APPROVED"
      ? { approvedBy: actor.userId, approvedAt: now, rejectionReason: null }
      : nextStatus === "REJECTED"
        ? { approvedBy: null, approvedAt: null, rejectionReason: rejectionReason ?? null }
        : nextStatus === "LOGGED"
          ? { approvedBy: null, approvedAt: null, rejectionReason: null }
          : {};
  const [updated] = await db
    .update(timeEntries)
    .set({ status: nextStatus, ...approvalPatch, updatedAt: now, updatedBy: actor.userId })
    .where(eq(timeEntries.id, id))
    .returning();
  return { previousStatus: existing.status, entry: updated };
}

export async function bulkApproveTimeEntriesCommand(
  db: DbOrTx,
  actor: TimesheetsActor,
  ids: readonly string[]
) {
  if (ids.length === 0) return { approvedCount: 0 };
  const now = new Date();
  const updated = await db
    .update(timeEntries)
    .set({
      status: "APPROVED",
      approvedBy: actor.userId,
      approvedAt: now,
      rejectionReason: null,
      updatedAt: now,
      updatedBy: actor.userId,
    })
    .where(
      and(
        inArray(timeEntries.id, [...ids]),
        eq(timeEntries.tenantId, actor.tenantId),
        eq(timeEntries.appId, actor.appId),
        inArray(timeEntries.status, ["LOGGED", "REJECTED"]),
        isNull(timeEntries.archivedAt)
      )
    )
    .returning({ id: timeEntries.id });
  return { approvedCount: updated.length };
}

export async function setTimeEntryBillableCommand(
  db: DbOrTx,
  actor: TimesheetsActor,
  id: string,
  isBillable: boolean,
  opts?: { canForceEditInvoiced?: boolean }
) {
  const existing = await getActiveEntryOrThrow(db, actor, id);
  if ((existing.status === "INVOICED" || existing.invoicedInInvoiceId) && !opts?.canForceEditInvoiced) {
    throw new Error("Invoiced time entries cannot change billability.");
  }
  const [updated] = await db
    .update(timeEntries)
    .set({ isBillable, updatedAt: new Date(), updatedBy: actor.userId })
    .where(eq(timeEntries.id, existing.id))
    .returning();
  return updated;
}
