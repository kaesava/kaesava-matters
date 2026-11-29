import { and, inArray, isNotNull, lt, sql } from "drizzle-orm";
import { tmQuotes } from "@kaesava/db/rings/tradie-matters";
import { assertTransition, type StatusWorkflowConfig } from "@kaesava/types/platform";

export type TmQuoteStatus =
  | "DRAFT"
  | "SENT"
  | "VIEWED"
  | "CHANGES_REQUESTED"
  | "ACCEPTED"
  | "DECLINED"
  | "SUPERSEDED";

export const TM_QUOTE_WORKFLOW: StatusWorkflowConfig<TmQuoteStatus> = {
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

export function assertQuoteTransition(from: TmQuoteStatus, to: TmQuoteStatus): void {
  assertTransition(TM_QUOTE_WORKFLOW, from, to, "quote");
}

/** Derived predicate: a SENT or VIEWED quote whose validUntil has passed. */
export function isQuoteExpiredExpr(now: Date = new Date()) {
  return and(
    inArray(tmQuotes.status, ["SENT", "VIEWED"]),
    isNotNull(tmQuotes.validUntil),
    lt(tmQuotes.validUntil, sql`${now.toISOString()}::timestamptz`)
  );
}
