import { z } from "zod";
import { assertTransition, type StatusWorkflowConfig } from "@kaesava/types/platform";

export type InvoiceStatus =
  | "DRAFT"
  | "SENT"
  | "PARTIALLY_PAID"
  | "PAID"
  | "DISPUTED"
  | "REFUNDED"
  | "VOID";

export const DEFAULT_INVOICE_WORKFLOW: StatusWorkflowConfig<InvoiceStatus> = {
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

export const DEFAULT_INVOICE_TRANSITIONS = DEFAULT_INVOICE_WORKFLOW.transitions;

export function assertValidInvoiceTransition(
  from: string,
  to: string,
  workflowOrGraph: StatusWorkflowConfig<InvoiceStatus> | Record<string, readonly string[]> = DEFAULT_INVOICE_WORKFLOW
): void {
  const workflow: StatusWorkflowConfig<InvoiceStatus> =
    "transitions" in workflowOrGraph
      ? (workflowOrGraph as StatusWorkflowConfig<InvoiceStatus>)
      : { ...DEFAULT_INVOICE_WORKFLOW, transitions: workflowOrGraph as Record<InvoiceStatus, readonly InvoiceStatus[]> };
  assertTransition(workflow, from as InvoiceStatus, to as InvoiceStatus, "invoice");
}

export const InvoiceSummarySchema = z.object({
  id: z.string().uuid(),
  invoiceNumber: z.string(),
  status: z.string(),
  totalIncTax: z.string(),
  balanceDue: z.string(),
  dueDate: z.string(),
}).strict();

export type InvoiceSummaryItem = z.infer<typeof InvoiceSummarySchema>;

export interface InvoicingUiConfig {
  pageTitle: string;
  pageSubtitle: string;
  singular: string;
  plural: string;
  addCta: string;
  emptyMessage: string;
  statusLabels?: Record<string, string>;
}
