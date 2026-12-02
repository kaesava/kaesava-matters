import { and, desc, eq, isNull } from "drizzle-orm";
import { tmJobs, timeEntries, users, type DbOrTx } from "@kaesava/db/rings/tradie-matters";

export async function listTimesheetsQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  jobId?: string,
  onlyUserId?: string
) {
  const filters = [
    eq(timeEntries.tenantId, tenantId),
    eq(timeEntries.appId, appId),
    isNull(timeEntries.archivedAt),
  ];
  if (jobId) filters.push(eq(timeEntries.entityId, jobId));
  if (onlyUserId) filters.push(eq(timeEntries.userId, onlyUserId));

  return db
    .select({
      entry: timeEntries,
      jobNumber: tmJobs.jobNumber,
      jobTitle: tmJobs.title,
      workerName: users.displayName,
      workerEmail: users.email,
    })
    .from(timeEntries)
    .leftJoin(tmJobs, eq(timeEntries.entityId, tmJobs.id))
    .leftJoin(users, eq(timeEntries.userId, users.id))
    .where(and(...filters))
    .orderBy(desc(timeEntries.startedAt));
}

export async function approveTimesheetCommand(
  db: DbOrTx,
  ctx: { tenantId: string; appId: string; userId: string },
  input: { entryId: string; isBillable: boolean; durationMinutes?: number; notes?: string }
) {
  const now = new Date();
  const [updated] = await db
    .update(timeEntries)
    .set({
      isBillable: input.isBillable,
      status: "APPROVED",
      approvedBy: ctx.userId,
      approvedAt: now,
      ...(input.durationMinutes !== undefined ? { durationMinutes: input.durationMinutes } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      updatedAt: now,
      updatedBy: ctx.userId,
    })
    .where(
      and(
        eq(timeEntries.id, input.entryId),
        eq(timeEntries.tenantId, ctx.tenantId),
        eq(timeEntries.appId, ctx.appId),
        isNull(timeEntries.archivedAt)
      )
    )
    .returning();
  if (!updated) throw new Error("Timesheet entry not found.");
  return updated;
}
