import { and, desc, eq, ilike, inArray, isNull, or } from "drizzle-orm";
import {
  contacts,
  tmJobAttachments,
  tmJobs,
  tmJobVisits,
  tmMaterialUsages,
  sites, timeEntries,
  tmVariations,
  users,
  type DbOrTx,
} from "@kaesava/db/rings/tradie-matters";

export interface ListJobsFilter {
  status?: string;
  customerId?: string;
  search?: string;
  limit?: number;
}

export async function listJobsQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  filter: ListJobsFilter,
  visibleJobIds?: string[] | null
) {
  if (visibleJobIds !== undefined && visibleJobIds !== null && visibleJobIds.length === 0) {
    return [];
  }
  const term = filter.search?.trim();
  const searchCond = term
    ? or(ilike(tmJobs.title, `%${term}%`), ilike(tmJobs.jobNumber, `%${term}%`))
    : undefined;

  return db
    .select()
    .from(tmJobs)
    .where(
      and(
        eq(tmJobs.tenantId, tenantId),
        eq(tmJobs.appId, appId),
        isNull(tmJobs.archivedAt),
        visibleJobIds ? inArray(tmJobs.id, visibleJobIds) : undefined,
        filter.status ? eq(tmJobs.status, filter.status) : undefined,
        filter.customerId ? eq(tmJobs.customerId, filter.customerId) : undefined,
        searchCond
      )
    )
    .orderBy(desc(tmJobs.updatedAt))
    .limit(filter.limit ?? 50);
}

async function fetchJobChildren(db: DbOrTx, tenantId: string, appId: string, jobId: string, onlyUserId?: string) {
  const [visits, jobTimeEntries, variations, materialUsages, attachments] = await Promise.all([
    db
      .select()
      .from(tmJobVisits)
      .where(and(eq(tmJobVisits.jobId, jobId), eq(tmJobVisits.tenantId, tenantId), isNull(tmJobVisits.archivedAt))),
    db
      .select({
        entry: timeEntries,
        workerName: users.displayName,
        workerEmail: users.email,
      })
      .from(timeEntries)
      .leftJoin(users, eq(timeEntries.userId, users.id))
      .where(
        and(
          eq(timeEntries.entityId, jobId),
          eq(timeEntries.tenantId, tenantId),
          isNull(timeEntries.archivedAt),
          onlyUserId ? eq(timeEntries.userId, onlyUserId) : undefined
        )
      ),
    db
      .select()
      .from(tmVariations)
      .where(and(eq(tmVariations.jobId, jobId), eq(tmVariations.tenantId, tenantId), isNull(tmVariations.archivedAt))),
    db
      .select()
      .from(tmMaterialUsages)
      .where(and(eq(tmMaterialUsages.jobId, jobId), eq(tmMaterialUsages.tenantId, tenantId), isNull(tmMaterialUsages.archivedAt)))
      .orderBy(desc(tmMaterialUsages.createdAt)),
    db
      .select()
      .from(tmJobAttachments)
      .where(and(eq(tmJobAttachments.jobId, jobId), eq(tmJobAttachments.tenantId, tenantId), eq(tmJobAttachments.appId, appId), isNull(tmJobAttachments.archivedAt))),
  ]);
  return {
    visits,
    timeEntries: jobTimeEntries.map((r) => ({ ...r.entry, workerName: r.workerName, workerEmail: r.workerEmail })),
    variations,
    materialUsages,
    attachments,
  };
}

export async function getJobDetailQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  jobId: string,
  options?: { canReadCostRates?: boolean; onlyUserId?: string }
) {
  const [job] = await db
    .select()
    .from(tmJobs)
    .where(and(eq(tmJobs.id, jobId), eq(tmJobs.tenantId, tenantId), eq(tmJobs.appId, appId), isNull(tmJobs.archivedAt)))
    .limit(1);
  if (!job) return null;

  const [customer] = await db.select().from(contacts).where(eq(contacts.id, job.customerId)).limit(1);
  const site = job.siteId
    ? (await db.select().from(sites).where(eq(sites.id, job.siteId)).limit(1))[0] ?? null
    : null;
  const children = await fetchJobChildren(db, tenantId, appId, job.id, options?.onlyUserId);
  const canReadCostRates = options?.canReadCostRates ?? true;

  return {
    job,
    customer: customer ?? null,
    site,
    ...children,
    timeEntries: canReadCostRates
      ? children.timeEntries
      : children.timeEntries.map((t) => ({ ...t, hourlyCostSnapshot: null })),
    materialUsages: canReadCostRates
      ? children.materialUsages
      : children.materialUsages.map((m) =>
          m.source === "RECEIPT_OCR" || m.receiptFileNoteId ? m : { ...m, unitCostSnapshot: null }
        ),
  };
}
