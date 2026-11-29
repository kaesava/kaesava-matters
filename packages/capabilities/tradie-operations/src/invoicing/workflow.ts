import { and, inArray, lt, sql } from "drizzle-orm";
import { tmInvoices } from "@kaesava/db/rings/tradie-matters";
import { assertTransition, type StatusWorkflowConfig } from "@kaesava/types/platform";

export type TmInvoiceStatus =
  | "DRAFT"
  | "SENT"
  | "PARTIALLY_PAID"
  | "PAID"
  | "DISPUTED"
  | "REFUNDED"
  | "VOID";

export const TM_INVOICE_WORKFLOW: StatusWorkflowConfig<TmInvoiceStatus> = {
  initialStatus: "DRAFT",
  statuses: {
    DRAFT: { tone: "neutral", labelKey: "tradieInvoices.statusDraft" },
    SENT: { tone: "info", labelKey: "tradieInvoices.statusSent" },
    PARTIALLY_PAID: { tone: "warning", labelKey: "tradieInvoices.statusPartiallyPaid" },
    PAID: { tone: "success", labelKey: "tradieInvoices.statusPaid" },
    DISPUTED: { tone: "danger", labelKey: "tradieInvoices.statusDisputed" },
    REFUNDED: { tone: "warning", labelKey: "tradieInvoices.statusRefunded" },
    VOID: { tone: "neutral", labelKey: "tradieInvoices.statusVoid" },
  },
  transitions: {
    DRAFT: ["SENT", "VOID"],
    SENT: ["PARTIALLY_PAID", "PAID", "DISPUTED", "VOID"],
    PARTIALLY_PAID: ["PAID", "DISPUTED", "VOID"],
    DISPUTED: ["SENT", "PARTIALLY_PAID", "PAID", "VOID"],
    PAID: ["REFUNDED", "PARTIALLY_PAID"],
    REFUNDED: [],
    VOID: [],
  },
};

export function assertInvoiceTransition(from: TmInvoiceStatus, to: TmInvoiceStatus): void {
  assertTransition(TM_INVOICE_WORKFLOW, from, to, "invoice");
}

/** Derived predicate: a SENT or PARTIALLY_PAID invoice whose dueDate is before today (YYYY-MM-DD). */
export function isInvoiceOverdueExpr(todayIsoDate: string) {
  return and(
    inArray(tmInvoices.status, ["SENT", "PARTIALLY_PAID"]),
    lt(tmInvoices.dueDate, sql`${todayIsoDate}::date`)
  );
}
