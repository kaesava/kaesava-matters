import { and, asc, eq, isNull, lte } from "drizzle-orm";
import { tmJobs, tmBusinessProfiles, tmPricebookItems, type DbOrTx } from "@kaesava/db/rings/tradie-matters";

export interface RepeatJobContext {
  tenantId: string;
  appId: string;
  userId: string;
}

export async function listDueRepeatRemindersQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  horizonDays = 14
) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + horizonDays);
  const cutoffIso = cutoff.toISOString().slice(0, 10);
  return db
    .select()
    .from(tmJobs)
    .where(
      and(
        eq(tmJobs.tenantId, tenantId),
        eq(tmJobs.appId, appId),
        eq(tmJobs.repeatReminderStatus, "PENDING"),
        lte(tmJobs.repeatReminderDate, cutoffIso),
        isNull(tmJobs.archivedAt)
      )
    )
    .orderBy(asc(tmJobs.repeatReminderDate));
}

export async function bookRepeatJobCommand(
  db: DbOrTx,
  ctx: RepeatJobContext,
  sourceJobId: string,
  scheduledStart?: string | null
) {
  const [source] = await db
    .select()
    .from(tmJobs)
    .where(and(eq(tmJobs.id, sourceJobId), eq(tmJobs.tenantId, ctx.tenantId), isNull(tmJobs.archivedAt)))
    .limit(1);
  if (!source) throw new Error("Source job not found.");

  const now = new Date();
  const [profile] = await db
    .select()
    .from(tmBusinessProfiles)
    .where(and(eq(tmBusinessProfiles.tenantId, ctx.tenantId), eq(tmBusinessProfiles.appId, ctx.appId)))
    .limit(1);
  const jobNumber = `JOB-${String(Math.floor(1000 + Math.random() * 9000))}`;
  const [created] = await db
    .insert(tmJobs)
    .values({
      id: crypto.randomUUID(),
      jobNumber,
      title: source.title,
      description: source.description,
      status: scheduledStart ? "SCHEDULED" : "APPROVED",
      priority: source.priority,
      customerId: source.customerId,
      siteId: source.siteId,
      leadTradieUserId: source.leadTradieUserId,
      scheduledStart: scheduledStart ? new Date(scheduledStart) : null,
      estimatedHours: source.estimatedHours,
      quotedAmountExTax: source.quotedAmountExTax,
      targetMarginPct: source.targetMarginPct ?? profile?.targetMarginPct ?? null,
      repeatedFromJobId: source.id,
      repeatIntervalDays: source.repeatIntervalDays,
      tenantId: ctx.tenantId,
      appId: ctx.appId,
      createdAt: now,
      createdBy: ctx.userId,
      updatedAt: now,
      updatedBy: ctx.userId,
    })
    .returning();

  await db
    .update(tmJobs)
    .set({ repeatReminderStatus: "BOOKED", updatedAt: now, updatedBy: ctx.userId })
    .where(eq(tmJobs.id, source.id));

  return created;
}

export async function snoozeOrDismissRepeatReminderCommand(
  db: DbOrTx,
  ctx: RepeatJobContext,
  jobId: string,
  action: "SNOOZE_7D" | "DISMISS"
) {
  const [job] = await db
    .select()
    .from(tmJobs)
    .where(and(eq(tmJobs.id, jobId), eq(tmJobs.tenantId, ctx.tenantId), isNull(tmJobs.archivedAt)))
    .limit(1);
  if (!job) throw new Error("Job not found.");

  const now = new Date();
  if (action === "DISMISS") {
    const [updated] = await db
      .update(tmJobs)
      .set({ repeatReminderStatus: "DISMISSED", updatedAt: now, updatedBy: ctx.userId })
      .where(eq(tmJobs.id, job.id))
      .returning();
    return updated;
  }

  const baseDate = job.repeatReminderDate ? new Date(`${job.repeatReminderDate}T00:00:00Z`) : now;
  baseDate.setUTCDate(baseDate.getUTCDate() + 7);
  const [updated] = await db
    .update(tmJobs)
    .set({
      repeatReminderDate: baseDate.toISOString().slice(0, 10),
      repeatReminderStatus: "PENDING",
      updatedAt: now,
      updatedBy: ctx.userId,
    })
    .where(eq(tmJobs.id, job.id))
    .returning();
  return updated;
}

export async function listRepeatSuggestedPricebookItemsQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string
) {
  return db
    .select({
      id: tmPricebookItems.id,
      name: tmPricebookItems.name,
      suggestRepeat: tmPricebookItems.suggestRepeat,
      defaultRepeatDays: tmPricebookItems.defaultRepeatDays,
    })
    .from(tmPricebookItems)
    .where(
      and(
        eq(tmPricebookItems.tenantId, tenantId),
        eq(tmPricebookItems.appId, appId),
        eq(tmPricebookItems.suggestRepeat, true),
        isNull(tmPricebookItems.archivedAt)
      )
    );
}

export async function setJobStatusReasonCommand(
  db: DbOrTx,
  ctx: RepeatJobContext,
  jobId: string,
  statusReason: string | null
) {
  const [updated] = await db
    .update(tmJobs)
    .set({ statusReason, updatedAt: new Date(), updatedBy: ctx.userId })
    .where(and(eq(tmJobs.id, jobId), eq(tmJobs.tenantId, ctx.tenantId), isNull(tmJobs.archivedAt)))
    .returning();
  return updated;
}
