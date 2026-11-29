import { z } from "zod";
import { assertTransition, type StatusWorkflowConfig } from "@kaesava/types/platform";

export type QuoteStatus =
  | "DRAFT"
  | "SENT"
  | "VIEWED"
  | "CHANGES_REQUESTED"
  | "ACCEPTED"
  | "DECLINED"
  | "SUPERSEDED";

export const DEFAULT_QUOTE_WORKFLOW: StatusWorkflowConfig<QuoteStatus> = {
  initialStatus: "DRAFT",
  statuses: {
    DRAFT: { tone: "neutral", labelKey: "tradieQuotes.statusDraft" },
    SENT: { tone: "info", labelKey: "tradieQuotes.statusSent" },
    VIEWED: { tone: "info", labelKey: "tradieQuotes.statusViewed" },
    CHANGES_REQUESTED: { tone: "warning", labelKey: "tradieQuotes.statusChangesRequested" },
    ACCEPTED: { tone: "success", labelKey: "tradieQuotes.statusAccepted" },
    DECLINED: { tone: "danger", labelKey: "tradieQuotes.statusDeclined" },
    SUPERSEDED: { tone: "neutral", labelKey: "tradieQuotes.statusSuperseded" },
  },
  transitions: {
    DRAFT: ["SENT"],
    SENT: ["VIEWED", "CHANGES_REQUESTED", "ACCEPTED", "DECLINED", "SUPERSEDED"],
    VIEWED: ["CHANGES_REQUESTED", "ACCEPTED", "DECLINED", "SUPERSEDED"],
    CHANGES_REQUESTED: ["SUPERSEDED"],
    ACCEPTED: [],
    DECLINED: ["SUPERSEDED"],
    SUPERSEDED: [],
  },
};

export const DEFAULT_QUOTE_TRANSITIONS = DEFAULT_QUOTE_WORKFLOW.transitions;

export function assertValidQuoteTransition(
  from: string,
  to: string,
  workflowOrGraph: StatusWorkflowConfig<QuoteStatus> | Record<string, readonly string[]> = DEFAULT_QUOTE_WORKFLOW
): void {
  const workflow: StatusWorkflowConfig<QuoteStatus> =
    "transitions" in workflowOrGraph
      ? (workflowOrGraph as StatusWorkflowConfig<QuoteStatus>)
      : { ...DEFAULT_QUOTE_WORKFLOW, transitions: workflowOrGraph as Record<QuoteStatus, readonly QuoteStatus[]> };
  assertTransition(workflow, from as QuoteStatus, to as QuoteStatus, "quote");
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
