import { t } from "@kaesava/i18n";
import type { ActivityCategory, ActivityItem, ActivityKind } from "@tradie-matters/capability-operations";

export type DatePreset = "LAST_7" | "LAST_30" | "THIS_MONTH" | "THIS_FY" | "ALL" | "CUSTOM";

export const ACTIVITY_KIND_LABEL_KEYS: Record<ActivityKind, string> = {
  PAYMENT: "tradiePulse.activityKindPayment",
  DEPOSIT: "tradiePulse.activityKindDeposit",
  INVOICE_ISSUED: "tradiePulse.activityKindInvoiceIssued",
  INVOICE_PAID: "tradiePulse.activityKindInvoicePaid",
  INVOICE_VOIDED: "tradiePulse.activityKindInvoiceVoided",
  CREDIT_NOTE: "tradiePulse.activityKindCreditNote",
  REFUND: "tradiePulse.activityKindRefund",
  QUOTE_ACCEPTED: "tradiePulse.activityKindQuoteAccepted",
  QUOTE_DECLINED: "tradiePulse.activityKindQuoteDeclined",
  VARIATION_APPROVED: "tradiePulse.activityKindVariationApproved",
  VARIATION_DECLINED: "tradiePulse.activityKindVariationDeclined",
  TIMESHEET_APPROVED: "tradiePulse.activityKindTimesheetApproved",
  SUPPLIER_BILL_APPROVED: "tradiePulse.activityKindSupplierBillApproved",
  PO_SENT: "tradiePulse.activityKindPoSent",
  JOB_COMPLETED: "tradiePulse.activityKindJobCompleted",
  JOB_CANCELLED: "tradiePulse.activityKindJobCancelled",
  COMM_SENT: "tradiePulse.activityKindCommSent",
  REVIEW_REQUEST_SENT: "tradiePulse.activityKindReviewRequestSent",
};

export const ACTIVITY_CATEGORY_KINDS: Record<ActivityCategory, ActivityKind[]> = {
  ALL: Object.keys(ACTIVITY_KIND_LABEL_KEYS) as ActivityKind[],
  BILLING: ["PAYMENT", "DEPOSIT", "INVOICE_ISSUED", "INVOICE_PAID", "INVOICE_VOIDED", "CREDIT_NOTE", "REFUND"],
  APPROVALS: ["QUOTE_ACCEPTED", "QUOTE_DECLINED", "VARIATION_APPROVED", "VARIATION_DECLINED", "TIMESHEET_APPROVED", "SUPPLIER_BILL_APPROVED", "PO_SENT"],
  CLOSED_JOBS: ["JOB_COMPLETED", "JOB_CANCELLED"],
  COMMS: ["COMM_SENT", "REVIEW_REQUEST_SENT"],
};

export function getActivityKindLabel(kind: ActivityKind): string {
  return t(ACTIVITY_KIND_LABEL_KEYS[kind]);
}

export function getActivityBadgeClass(kind: ActivityKind): string {
  if (["PAYMENT", "DEPOSIT", "INVOICE_PAID", "QUOTE_ACCEPTED", "VARIATION_APPROVED", "JOB_COMPLETED"].includes(kind)) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (["REFUND", "INVOICE_VOIDED", "QUOTE_DECLINED", "VARIATION_DECLINED", "JOB_CANCELLED"].includes(kind)) {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  if (["CREDIT_NOTE", "SUPPLIER_BILL_APPROVED"].includes(kind)) {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  return "bg-blue-50 text-blue-700 border-blue-200";
}

export function resolveDatePresetRange(preset: DatePreset, customFrom: string, customTo: string): { dateFrom?: string; dateTo?: string } {
  const now = new Date();
  if (preset === "ALL") return {};
  if (preset === "CUSTOM") {
    return {
      dateFrom: customFrom ? new Date(`${customFrom}T00:00:00.000Z`).toISOString() : undefined,
      dateTo: customTo ? new Date(`${customTo}T23:59:59.999Z`).toISOString() : undefined,
    };
  }
  const start = new Date(now);
  if (preset === "LAST_7") start.setUTCDate(start.getUTCDate() - 7);
  else if (preset === "LAST_30") start.setUTCDate(start.getUTCDate() - 30);
  else if (preset === "THIS_MONTH") start.setUTCDate(1);
  else if (preset === "THIS_FY") {
    const fyYear = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
    start.setUTCFullYear(fyYear, 6, 1);
  }
  start.setUTCHours(0, 0, 0, 0);
  return { dateFrom: start.toISOString(), dateTo: now.toISOString() };
}

export function getActivityEntityHref(item: ActivityItem): string | null {
  if (item.entityType === "INVOICE") return `/dashboard/invoices/${item.entityId}`;
  if (item.entityType === "QUOTE") return `/dashboard/quotes/${item.entityId}`;
  if (item.entityType === "JOB") return `/dashboard/jobs/${item.entityId}`;
  if (item.entityType === "VARIATION" && item.jobId) return `/dashboard/jobs/${item.jobId}`;
  if (item.entityType === "TIMESHEET") return "/dashboard/timesheets";
  if (item.entityType === "SUPPLIER_BILL" || item.entityType === "PURCHASE_ORDER") return "/dashboard/suppliers";
  return null;
}

export function buildActivityCsv(rows: ActivityItem[]): string {
  const header = "Date,Category,Event,Reference,Summary,Customer/Party,Job,Actor/Method,Amount";
  const esc = (v: string | null) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const body = rows.map((r) =>
    [r.occurredAt, r.category, getActivityKindLabel(r.kind), r.reference, r.title, r.partyName, r.jobNumber, r.actorOrMethod, r.amount]
      .map(esc)
      .join(",")
  );
  return [header, ...body].join("\n");
}
