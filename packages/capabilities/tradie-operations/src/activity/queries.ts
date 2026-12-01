import { and, eq, inArray, isNull } from "drizzle-orm";
import {
  contacts,
  timeEntries,
  tmCommLogs,
  tmCreditNotes,
  tmInvoicePayments,
  tmInvoiceRefunds,
  tmInvoices,
  tmJobs,
  tmPurchaseOrders,
  tmQuotes,
  tmReviewRequests,
  tmSupplierBills,
  tmVariations,
  users,
  type DbOrTx,
} from "@kaesava/db/rings/tradie-matters";
import {
  mapApprovalActivity,
  mapBillingActivity,
  mapClosedJobActivity,
  mapCommActivity,
  type ActivityLookupMaps,
} from "./mappers.js";
import type { ActivityItem, ActivityListResponse, ActivitySummary, ExportActivityInput, ListActivityInput } from "./schemas.js";

async function loadLookupMaps(db: DbOrTx, tenantId: string, appId: string): Promise<{ maps: ActivityLookupMaps; customerList: { id: string; name: string }[] }> {
  const [customerRows, jobRows, invoiceRows, userRows] = await Promise.all([
    db.select({ id: contacts.id, name: contacts.name }).from(contacts).where(and(eq(contacts.tenantId, tenantId), eq(contacts.appId, appId), isNull(contacts.archivedAt))),
    db.select({ id: tmJobs.id, jobNumber: tmJobs.jobNumber, title: tmJobs.title, customerId: tmJobs.customerId }).from(tmJobs).where(and(eq(tmJobs.tenantId, tenantId), eq(tmJobs.appId, appId), isNull(tmJobs.archivedAt))),
    db.select({ id: tmInvoices.id, invoiceNumber: tmInvoices.invoiceNumber, invoiceType: tmInvoices.invoiceType, customerId: tmInvoices.customerId, jobId: tmInvoices.jobId }).from(tmInvoices).where(and(eq(tmInvoices.tenantId, tenantId), eq(tmInvoices.appId, appId), isNull(tmInvoices.archivedAt))),
    db.select({ id: users.id, email: users.email }).from(users),
  ]);
  const maps: ActivityLookupMaps = {
    customers: new Map(customerRows.map((c) => [c.id, c.name])),
    jobs: new Map(jobRows.map((j) => [j.id, { jobNumber: j.jobNumber, title: j.title, customerId: j.customerId }])),
    invoices: new Map(invoiceRows.map((i) => [i.id, { invoiceNumber: i.invoiceNumber, invoiceType: i.invoiceType, customerId: i.customerId, jobId: i.jobId }])),
    users: new Map(userRows.map((u) => [u.id, u.email ?? "Team"])),
  };
  const customerList = [...customerRows].sort((a, b) => a.name.localeCompare(b.name));
  return { maps, customerList };
}

async function fetchCategoryItems(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  category: ListActivityInput["category"],
  maps: ActivityLookupMaps,
  canReadCostRates: boolean
): Promise<ActivityItem[]> {
  const items: ActivityItem[] = [];
  if (category === "ALL" || category === "BILLING") {
    const [payments, invoices, credits, refunds] = await Promise.all([
      db.select().from(tmInvoicePayments).where(and(eq(tmInvoicePayments.tenantId, tenantId), eq(tmInvoicePayments.appId, appId), isNull(tmInvoicePayments.archivedAt))),
      db.select().from(tmInvoices).where(and(eq(tmInvoices.tenantId, tenantId), eq(tmInvoices.appId, appId), isNull(tmInvoices.archivedAt))),
      db.select().from(tmCreditNotes).where(and(eq(tmCreditNotes.tenantId, tenantId), eq(tmCreditNotes.appId, appId), isNull(tmCreditNotes.archivedAt))),
      db.select().from(tmInvoiceRefunds).where(and(eq(tmInvoiceRefunds.tenantId, tenantId), eq(tmInvoiceRefunds.appId, appId), isNull(tmInvoiceRefunds.archivedAt))),
    ]);
    items.push(...mapBillingActivity({ payments, invoices, credits, refunds }, maps));
  }
  if (category === "ALL" || category === "APPROVALS") {
    const [quotes, variations, timesheets, supplierBills, purchaseOrders] = await Promise.all([
      db.select().from(tmQuotes).where(and(eq(tmQuotes.tenantId, tenantId), eq(tmQuotes.appId, appId), inArray(tmQuotes.status, ["ACCEPTED", "DECLINED"]), isNull(tmQuotes.archivedAt))),
      db.select().from(tmVariations).where(and(eq(tmVariations.tenantId, tenantId), eq(tmVariations.appId, appId), inArray(tmVariations.status, ["APPROVED", "DECLINED", "REJECTED"]), isNull(tmVariations.archivedAt))),
      db.select().from(timeEntries).where(and(eq(timeEntries.tenantId, tenantId), eq(timeEntries.appId, appId), eq(timeEntries.status, "APPROVED"), isNull(timeEntries.archivedAt))),
      db.select().from(tmSupplierBills).where(and(eq(tmSupplierBills.tenantId, tenantId), eq(tmSupplierBills.appId, appId), inArray(tmSupplierBills.status, ["APPROVED", "PAID"]), isNull(tmSupplierBills.archivedAt))),
      db.select().from(tmPurchaseOrders).where(and(eq(tmPurchaseOrders.tenantId, tenantId), eq(tmPurchaseOrders.appId, appId), inArray(tmPurchaseOrders.status, ["SENT", "CONVERTED"]), isNull(tmPurchaseOrders.archivedAt))),
    ]);
    items.push(...mapApprovalActivity({ quotes, variations, timesheets, supplierBills, purchaseOrders, canReadCostRates }, maps));
  }
  if (category === "ALL" || category === "CLOSED_JOBS") {
    const jobs = await db.select().from(tmJobs).where(and(eq(tmJobs.tenantId, tenantId), eq(tmJobs.appId, appId), inArray(tmJobs.status, ["COMPLETED", "INVOICED", "PAID", "CANCELLED"]), isNull(tmJobs.archivedAt)));
    items.push(...mapClosedJobActivity(jobs, maps));
  }
  if (category === "COMMS") {
    const [comms, reviews] = await Promise.all([
      db.select().from(tmCommLogs).where(and(eq(tmCommLogs.tenantId, tenantId), eq(tmCommLogs.appId, appId), isNull(tmCommLogs.archivedAt))),
      db.select().from(tmReviewRequests).where(and(eq(tmReviewRequests.tenantId, tenantId), eq(tmReviewRequests.appId, appId), isNull(tmReviewRequests.archivedAt))),
    ]);
    items.push(...mapCommActivity(comms, reviews, maps));
  }
  return items;
}

function filterAndSortItems(items: ActivityItem[], input: ExportActivityInput): ActivityItem[] {
  const term = input.search?.toLowerCase();
  const filtered = items.filter((item) => {
    if (input.kind && item.kind !== input.kind) return false;
    if (input.customerId && item.customerId !== input.customerId) return false;
    if (input.jobId && item.jobId !== input.jobId) return false;
    if (input.dateFrom && item.occurredAt < input.dateFrom) return false;
    if (input.dateTo && item.occurredAt > input.dateTo) return false;
    if (term) {
      const hay = [item.reference, item.title, item.subtitle, item.partyName, item.jobNumber, item.actorOrMethod, item.detailNotes]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  });
  return filtered.sort((a, b) =>
    input.sortDir === "asc" ? a.occurredAt.localeCompare(b.occurredAt) : b.occurredAt.localeCompare(a.occurredAt)
  );
}

function computeSummary(items: ActivityItem[]): ActivitySummary {
  let paymentsIn = 0;
  let creditsAndRefunds = 0;
  let approvedValue = 0;
  for (const item of items) {
    const val = item.amount ? Number(item.amount) : 0;
    if (item.kind === "PAYMENT" || item.kind === "DEPOSIT") paymentsIn += val;
    else if (item.kind === "CREDIT_NOTE" || item.kind === "REFUND") creditsAndRefunds += Math.abs(val);
    else if (item.kind === "QUOTE_ACCEPTED" || item.kind === "VARIATION_APPROVED") approvedValue += val;
  }
  return {
    paymentsIn: paymentsIn.toFixed(2),
    creditsAndRefunds: creditsAndRefunds.toFixed(2),
    approvedValue: approvedValue.toFixed(2),
    totalCount: items.length,
  };
}

export async function listActivityQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  input: Partial<ListActivityInput> = {},
  options: { canReadCostRates: boolean } = { canReadCostRates: false }
): Promise<ActivityListResponse> {
  const normalized: ListActivityInput = {
    category: input.category ?? "ALL",
    kind: input.kind,
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
    customerId: input.customerId,
    jobId: input.jobId,
    search: input.search,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 25,
    sortDir: input.sortDir ?? "desc",
  };
  const { maps, customerList } = await loadLookupMaps(db, tenantId, appId);
  const raw = await fetchCategoryItems(db, tenantId, appId, normalized.category, maps, options.canReadCostRates);
  const sorted = filterAndSortItems(raw, normalized);
  const summary = computeSummary(sorted);
  const start = (normalized.page - 1) * normalized.pageSize;
  return {
    items: sorted.slice(start, start + normalized.pageSize),
    total: sorted.length,
    page: normalized.page,
    pageSize: normalized.pageSize,
    summary,
    customers: customerList,
  };
}

export async function exportActivityCsvRowsQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  input: Partial<ExportActivityInput> = {},
  options: { canReadCostRates: boolean } = { canReadCostRates: false }
): Promise<ActivityItem[]> {
  const normalized: ExportActivityInput = {
    category: input.category ?? "ALL",
    kind: input.kind,
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
    customerId: input.customerId,
    jobId: input.jobId,
    search: input.search,
    sortDir: input.sortDir ?? "desc",
  };
  const { maps } = await loadLookupMaps(db, tenantId, appId);
  const raw = await fetchCategoryItems(db, tenantId, appId, normalized.category, maps, options.canReadCostRates);
  return filterAndSortItems(raw, normalized).slice(0, 5000);
}
