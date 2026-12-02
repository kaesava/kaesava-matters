import { t } from "@kaesava/i18n";
import type { ActivityItem, ActivityKind } from "@tradie-matters/capability-operations";

export type MobileDatePreset = "LAST_7" | "LAST_30" | "THIS_MONTH" | "THIS_FY" | "ALL";

export const MOBILE_ACTIVITY_KIND_LABEL_KEYS: Record<ActivityKind, string> = {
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

export function getMobileActivityKindLabel(kind: ActivityKind): string {
  return t(MOBILE_ACTIVITY_KIND_LABEL_KEYS[kind]);
}

export function getMobileBadgeColors(kind: ActivityKind): { bg: string; text: string } {
  if (["PAYMENT", "DEPOSIT", "INVOICE_PAID", "QUOTE_ACCEPTED", "VARIATION_APPROVED", "JOB_COMPLETED"].includes(kind)) {
    return { bg: "#ECFDF5", text: "#047857" };
  }
  if (["REFUND", "INVOICE_VOIDED", "QUOTE_DECLINED", "VARIATION_DECLINED", "JOB_CANCELLED"].includes(kind)) {
    return { bg: "#FFF1F2", text: "#BE123C" };
  }
  if (["CREDIT_NOTE", "SUPPLIER_BILL_APPROVED"].includes(kind)) {
    return { bg: "#FFFBEB", text: "#B45309" };
  }
  return { bg: "#EFF6FF", text: "#1D4ED8" };
}

export function resolveMobileDateRange(preset: MobileDatePreset): { dateFrom?: string; dateTo?: string } {
  if (preset === "ALL") return {};
  const now = new Date();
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

export function buildMobileActivityCsv(rows: ActivityItem[]): string {
  const header = "Date,Category,Event,Reference,Summary,Customer/Party,Job,Actor/Method,Amount";
  const esc = (v: string | null) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const body = rows.map((r) =>
    [r.occurredAt, r.category, getMobileActivityKindLabel(r.kind), r.reference, r.title, r.partyName, r.jobNumber, r.actorOrMethod, r.amount]
      .map(esc)
      .join(",")
  );
  return [header, ...body].join("\n");
}
