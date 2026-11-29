import { and, eq, inArray, isNull } from "drizzle-orm";
import { generatePortalToken, hashPortalToken } from "@kaesava/core";
import {
  tmQuoteLines,
  tmQuoteOptionGroups,
  tmQuotes,
  type DbOrTx,
} from "@kaesava/db/rings/tradie-matters";
import { assertQuoteTransition, type TmQuoteStatus } from "./workflow.js";

function nextRevisionNumber(quoteNumber: string, nextVersion: number): string {
  const base = quoteNumber.replace(/-R\d+$/, "");
  return `${base}-R${nextVersion}`;
}

export async function requestQuoteChangesViaPortalCommand(
  db: DbOrTx,
  rawToken: string,
  note: string
) {
  const tokenHash = await hashPortalToken(rawToken);
  const [quote] = await db
    .select()
    .from(tmQuotes)
    .where(and(eq(tmQuotes.portalTokenHash, tokenHash), isNull(tmQuotes.archivedAt)))
    .limit(1);
  if (!quote) throw new Error("Quote portal link is invalid or expired.");

  assertQuoteTransition(quote.status as TmQuoteStatus, "CHANGES_REQUESTED");
  const now = new Date();
  const [updated] = await db
    .update(tmQuotes)
    .set({
      status: "CHANGES_REQUESTED",
      changeRequestNote: note.trim(),
      changeRequestedAt: now,
      updatedAt: now,
    })
    .where(and(eq(tmQuotes.id, quote.id), inArray(tmQuotes.status, ["SENT", "VIEWED"])))
    .returning();
  if (!updated) throw new Error("Quote status changed concurrently.");
  return updated;
}

export async function reviseQuoteCommand(
  db: DbOrTx,
  ctx: { tenantId: string; appId: string; userId: string },
  quoteId: string
) {
  const [source] = await db
    .select()
    .from(tmQuotes)
    .where(and(eq(tmQuotes.id, quoteId), eq(tmQuotes.tenantId, ctx.tenantId), isNull(tmQuotes.archivedAt)))
    .limit(1);
  if (!source) throw new Error("Quote not found.");

  assertQuoteTransition(source.status as TmQuoteStatus, "SUPERSEDED");
  const now = new Date();
  const [superseded] = await db
    .update(tmQuotes)
    .set({ status: "SUPERSEDED", updatedAt: now, updatedBy: ctx.userId })
    .where(
      and(
        eq(tmQuotes.id, source.id),
        inArray(tmQuotes.status, ["SENT", "VIEWED", "CHANGES_REQUESTED", "DECLINED"])
      )
    )
    .returning();
  if (!superseded) throw new Error("Quote was already revised or accepted.");

  const nextVersion = source.version + 1;
  const { tokenHash } = await generatePortalToken();
  const [revised] = await db
    .insert(tmQuotes)
    .values({
      id: crypto.randomUUID(),
      quoteNumber: nextRevisionNumber(source.quoteNumber, nextVersion),
      title: source.title,
      description: source.description,
      status: "DRAFT",
      customerId: source.customerId,
      siteId: source.siteId,
      jobId: source.jobId,
      previousQuoteId: source.id,
      version: nextVersion,
      validUntil: source.validUntil,
      gstMode: source.gstMode,
      subtotalExTax: source.subtotalExTax,
      totalTax: source.totalTax,
      totalIncTax: source.totalIncTax,
      depositType: source.depositType,
      depositValue: source.depositValue,
      depositAmountDue: source.depositAmountDue,
      portalTokenHash: tokenHash,
      followUpEnabled: source.followUpEnabled,
      notes: source.notes,
      tenantId: ctx.tenantId,
      appId: ctx.appId,
      createdAt: now,
      createdBy: ctx.userId,
      updatedAt: now,
      updatedBy: ctx.userId,
    })
    .returning();

  const [groups, lines] = await Promise.all([
    db
      .select()
      .from(tmQuoteOptionGroups)
      .where(and(eq(tmQuoteOptionGroups.quoteId, source.id), isNull(tmQuoteOptionGroups.archivedAt))),
    db
      .select()
      .from(tmQuoteLines)
      .where(and(eq(tmQuoteLines.quoteId, source.id), isNull(tmQuoteLines.archivedAt))),
  ]);

  const groupIdMap = new Map<string, string>();
  if (groups.length > 0) {
    await db.insert(tmQuoteOptionGroups).values(
      groups.map((g) => {
        const newGroupId = crypto.randomUUID();
        groupIdMap.set(g.id, newGroupId);
        return {
          ...g,
          id: newGroupId,
          quoteId: revised.id,
          createdAt: now,
          createdBy: ctx.userId,
          updatedAt: now,
          updatedBy: ctx.userId,
        };
      })
    );
  }

  if (lines.length > 0) {
    await db.insert(tmQuoteLines).values(
      lines.map((l) => ({
        ...l,
        id: crypto.randomUUID(),
        quoteId: revised.id,
        optionGroupId: l.optionGroupId ? (groupIdMap.get(l.optionGroupId) ?? null) : null,
        createdAt: now,
        createdBy: ctx.userId,
        updatedAt: now,
        updatedBy: ctx.userId,
      }))
    );
  }

  return revised;
}
