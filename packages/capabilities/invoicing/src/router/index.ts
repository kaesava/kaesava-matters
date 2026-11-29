export { DEFAULT_INVOICE_TRANSITIONS, assertValidInvoiceTransition } from "../index.js";

export interface InvoicePaymentEvent {
  invoiceId: string;
  amount: string;
  newBalanceDue: string;
}
