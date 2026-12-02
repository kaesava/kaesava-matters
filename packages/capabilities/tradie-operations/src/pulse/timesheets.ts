import { and, desc, eq, gte, isNotNull, isNull, lte } from "drizzle-orm";
import { computeWeeklyOvertimeSummary } from "@kaesava/capability-timesheets";
import { timeEntries, tmInvoices, tmJobs, tmJobVisits, users, type DbOrTx } from "@kaesava/db/rings/tradie-matters";

export interface TimesheetsListFilter {
  jobId?: string;
  userId?: string;
  status?: string;
  isBillable?: boolean;
  invoiced?: boolean;
  dateFrom?: string;
  dateTo?: string;
  onlyUserId?: string;
  limit?: number;
}

export async function listTimesheetsQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  filter?: TimesheetsListFilter
) {
  const effectiveUserId = filter?.onlyUserId ?? filter?.userId;
  const invoicedCond =
    filter?.invoiced === true
      ? isNotNull(timeEntries.invoicedInInvoiceId)
      : filter?.invoiced === false
        ? isNull(timeEntries.invoicedInInvoiceId)
        : undefined;

  return db
    .select({
      entry: timeEntries,
      jobNumber: tmJobs.jobNumber,
      jobTitle: tmJobs.title,
      visitTitle: tmJobVisits.title,
      invoiceNumber: tmInvoices.invoiceNumber,
      workerName: users.displayName,
      workerEmail: users.email,
    })
    .from(timeEntries)
    .leftJoin(tmJobs, and(eq(timeEntries.entityType, "WORK_ORDER"), eq(timeEntries.entityId, tmJobs.id)))
    .leftJoin(tmJobVisits, eq(timeEntries.subEntityId, tmJobVisits.id))
    .leftJoin(tmInvoices, eq(timeEntries.invoicedInInvoiceId, tmInvoices.id))
    .leftJoin(users, eq(timeEntries.userId, users.id))
    .where(
      and(
        eq(timeEntries.tenantId, tenantId),
        eq(timeEntries.appId, appId),
        isNull(timeEntries.archivedAt),
        filter?.jobId ? eq(timeEntries.entityId, filter.jobId) : undefined,
        effectiveUserId ? eq(timeEntries.userId, effectiveUserId) : undefined,
        filter?.status ? eq(timeEntries.status, filter.status) : undefined,
        filter?.isBillable !== undefined ? eq(timeEntries.isBillable, filter.isBillable) : undefined,
        invoicedCond,
        filter?.dateFrom ? gte(timeEntries.startedAt, new Date(filter.dateFrom)) : undefined,
        filter?.dateTo ? lte(timeEntries.startedAt, new Date(filter.dateTo)) : undefined
      )
    )
    .orderBy(desc(timeEntries.startedAt))
    .limit(filter?.limit ?? 200);
}

export async function getTimesheetPeriodSummaryQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  filter: TimesheetsListFilter,
  canReadCostRates: boolean,
  currentUserId?: string
) {
  const [rows, runningRows] = await Promise.all([
    listTimesheetsQuery(db, tenantId, appId, { ...filter, limit: 500 }),
    currentUserId
      ? db
          .select({ id: timeEntries.id, startedAt: timeEntries.startedAt })
          .from(timeEntries)
          .where(
            and(
              eq(timeEntries.tenantId, tenantId),
              eq(timeEntries.appId, appId),
              eq(timeEntries.userId, currentUserId),
              eq(timeEntries.status, "RUNNING"),
              isNull(timeEntries.archivedAt)
            )
          )
          .limit(1)
      : Promise.resolve([]),
  ]);
  const otMap = computeWeeklyOvertimeSummary(
    rows.map((r) => ({ userId: r.entry.userId, startedAt: r.entry.startedAt, durationMinutes: r.entry.durationMinutes }))
  );

  let totalMinutes = 0;
  let billableMinutes = 0;
  let pendingCount = 0;
  let totalCost = 0;

  const workerNames = new Map<string, string>();
  for (const r of rows) {
    totalMinutes += r.entry.durationMinutes;
    if (r.entry.isBillable) billableMinutes += r.entry.durationMinutes;
    if (r.entry.status === "LOGGED" || r.entry.status === "REJECTED") pendingCount += 1;
    totalCost += (r.entry.durationMinutes / 60) * Number(r.entry.hourlyCostSnapshot);
    if (!workerNames.has(r.entry.userId)) {
      workerNames.set(r.entry.userId, r.workerName || r.workerEmail || "Crew");
    }
  }

  let overtimeMinutes = 0;
  const workers = Array.from(otMap.values()).map((w) => {
    overtimeMinutes += w.overtimeMinutes;
    return { ...w, workerName: workerNames.get(w.userId) ?? "Crew" };
  });

  return {
    totalMinutes,
    billableMinutes,
    pendingCount,
    overtimeMinutes,
    labourCost: canReadCostRates ? Math.round((totalCost + Number.EPSILON) * 100) / 100 : null,
    workers,
    runningEntry: runningRows[0] ?? null,
  };
}

function csvCell(val: unknown): string {
  const str = String(val ?? "");
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

export async function exportTimesheetsCsvQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  filter: TimesheetsListFilter,
  canReadCostRates: boolean
) {
  const rows = await listTimesheetsQuery(db, tenantId, appId, { ...filter, limit: 500 });
  const headers = [
    "Worker",
    "Job",
    "Visit",
    "StartedAt",
    "EndedAt",
    "BreakMinutes",
    "NetMinutes",
    "Billable",
    "Status",
    "InvoiceNumber",
    ...(canReadCostRates ? ["HourlyCost", "HourlyCharge"] : []),
    "Notes",
  ];
  const lines = rows.map((r) => [
    r.workerName || r.workerEmail || "",
    r.jobNumber ? `${r.jobNumber} - ${r.jobTitle ?? ""}` : "General",
    r.visitTitle ?? "",
    r.entry.startedAt.toISOString(),
    r.entry.endedAt ? r.entry.endedAt.toISOString() : "",
    r.entry.breakMinutes,
    r.entry.durationMinutes,
    r.entry.isBillable ? "Yes" : "No",
    r.entry.status,
    r.invoiceNumber ?? "",
    ...(canReadCostRates ? [r.entry.hourlyCostSnapshot, r.entry.hourlyChargeSnapshot] : []),
    r.entry.notes ?? "",
  ]);
  return [headers.join(","), ...lines.map((l) => l.map(csvCell).join(","))].join("\n");
}
