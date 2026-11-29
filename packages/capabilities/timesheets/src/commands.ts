import { and, desc, eq, isNull } from "drizzle-orm";
import { timeEntries, type DbOrTx } from "@kaesava/db/rings/capabilities";
import { assertValidTimesheetTransition, type CreateTimeEntryInputType } from "./schemas.js";

export interface TimesheetsActor {
  tenantId: string;
  appId: string;
  userId: string;
}

export async function listTimeEntriesQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  filters?: { entityId?: string; userId?: string; status?: string; limit?: number }
) {
  return db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.tenantId, tenantId),
        eq(timeEntries.appId, appId),
        isNull(timeEntries.archivedAt),
        filters?.entityId ? eq(timeEntries.entityId, filters.entityId) : undefined,
        filters?.userId ? eq(timeEntries.userId, filters.userId) : undefined,
        filters?.status ? eq(timeEntries.status, filters.status) : undefined
      )
    )
    .orderBy(desc(timeEntries.startedAt))
    .limit(filters?.limit ?? 50);
}

export async function createTimeEntryCommand(
  db: DbOrTx,
  actor: TimesheetsActor,
  input: CreateTimeEntryInputType
) {
  const now = new Date();
  const [created] = await db
    .insert(timeEntries)
    .values({
      ...input,
      userId: actor.userId,
      startedAt: new Date(input.startedAt),
      endedAt: input.endedAt ? new Date(input.endedAt) : null,
      status: input.endedAt ? "LOGGED" : "RUNNING",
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

export async function transitionTimeEntryCommand(
  db: DbOrTx,
  actor: TimesheetsActor,
  id: string,
  nextStatus: string,
  transitionGraph?: Record<string, readonly string[]>
) {
  const [existing] = await db
    .select()
    .from(timeEntries)
    .where(and(eq(timeEntries.id, id), eq(timeEntries.tenantId, actor.tenantId), eq(timeEntries.appId, actor.appId), isNull(timeEntries.archivedAt)))
    .limit(1);
  if (!existing) throw new Error("Time entry not found.");
  assertValidTimesheetTransition(existing.status, nextStatus, transitionGraph);
  const now = new Date();
  const [updated] = await db
    .update(timeEntries)
    .set({
      status: nextStatus,
      ...(nextStatus === "APPROVED" ? { approvedBy: actor.userId, approvedAt: now } : {}),
      updatedAt: now,
      updatedBy: actor.userId,
    })
    .where(eq(timeEntries.id, id))
    .returning();
  return { previousStatus: existing.status, entry: updated };
}
