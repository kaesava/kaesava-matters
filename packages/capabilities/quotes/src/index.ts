import { z } from "zod";

export const DEFAULT_QUOTE_TRANSITIONS: Record<string, readonly string[]> = {
  DRAFT: ["SENT", "EXPIRED"],
  SENT: ["VIEWED", "ACCEPTED", "DECLINED", "EXPIRED"],
  VIEWED: ["ACCEPTED", "DECLINED", "EXPIRED"],
  ACCEPTED: [],
  DECLINED: ["DRAFT"],
  EXPIRED: ["DRAFT"],
};

export function assertValidQuoteTransition(
  from: string,
  to: string,
  graph: Record<string, readonly string[]> = DEFAULT_QUOTE_TRANSITIONS
): void {
  const allowed = graph[from] ?? [];
  if (!allowed.includes(to)) {
    throw new Error(`Invalid quote status transition: ${from} -> ${to}`);
  }
}

export const QuoteSummarySchema = z.object({
  id: z.string().uuid(),
  quoteNumber: z.string(),
  title: z.string(),
  status: z.string(),
  totalIncTax: z.string(),
  contactId: z.string().uuid(),
}).strict();

export type QuoteSummaryItem = z.infer<typeof QuoteSummarySchema>;

export interface QuotesUiConfig {
  pageTitle: string;
  pageSubtitle: string;
  singular: string;
  plural: string;
  addCta: string;
  emptyMessage: string;
  statusLabels?: Record<string, string>;
}
