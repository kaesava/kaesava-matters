import { z } from "zod";

export const DEFAULT_INVOICE_TRANSITIONS: Record<string, readonly string[]> = {
  DRAFT: ["SENT", "VOID"],
  SENT: ["PARTIALLY_PAID", "PAID", "OVERDUE", "VOID"],
  PARTIALLY_PAID: ["PAID", "OVERDUE", "VOID"],
  OVERDUE: ["PARTIALLY_PAID", "PAID", "VOID"],
  PAID: [],
  VOID: [],
};

export function assertValidInvoiceTransition(
  from: string,
  to: string,
  graph: Record<string, readonly string[]> = DEFAULT_INVOICE_TRANSITIONS
): void {
  const allowed = graph[from] ?? [];
  if (!allowed.includes(to)) {
    throw new Error(`Invalid invoice status transition: ${from} -> ${to}`);
  }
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
