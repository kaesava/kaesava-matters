import { t } from "@kaesava/i18n";
import type { ActivityItem, ActivityKind } from "@tradie-matters/capability-operations";

export type DatePreset = "LAST_7" | "LAST_30" | "THIS_MONTH" | "THIS_FY" | "ALL" | "CUSTOM";

export const ACTIVITY_KIND_LABELS: Record<ActivityKind, string> = {
  PAYMENT: t("tradiePulse.activityKindPayment"),
  DEPOSIT: t("tradiePulse.activityKindDeposit"),
  INVOICE_ISSUED: t("tradiePulse.activityKindInvoiceIssued"),
  INVOICE_PAID: t("tradiePulse.activityKindInvoicePaid"),
  INVOICE_VOIDED: t("tradiePulse.activityKindInvoiceVoided"),
  CREDIT_NOTE: t("tradiePulse.activityKindCreditNote"),
  REFUND: t("tradiePulse.activityKindRefund"),
  QUOTE_ACCEPTED: t("tradiePulse.activityKindQuoteAccepted"),
  QUOTE_DECLINED: t("tradiePulse.activityKindQuoteDeclined"),
  VARIATION_APPROVED: t("tradiePulse.activityKindVariationApproved"),
  VARIATION_DECLINED: t("tradiePulse.activityKindVariationDeclined"),
  TIMESHEET_APPROVED: t("tradiePulse.activityKindTimesheetApproved"),
  SUPPLIER_BILL_APPROVED: t("tradiePulse.activityKindSupplierBillApproved"),
  PO_SENT: t("tradiePulse.activityKindPoSent"),
  JOB_COMPLETED: t("tradiePulse.activityKindJobCompleted"),
  JOB_CANCELLED: t("tradiePulse.activityKindJobCancelled"),
  COMM_SENT: t("tradiePulse.activityKindCommSent"),
  REVIEW_REQUEST_SENT: t("tradiePulse.activityKindReviewRequestSent"),
};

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
    [r.occurredAt, r.category, ACTIVITY_KIND_LABELS[r.kind], r.reference, r.title, r.partyName, r.jobNumber, r.actorOrMethod, r.amount]
      .map(esc)
      .join(",")
  );
  return [header, ...body].join("\n");
}
