import { z } from "zod";
import { requestQuoteChangesViaPortalCommand, reviseQuoteCommand } from "../quotes/revisions.js";
import {
  AcceptQuoteViaPortalInput,
  CreateQuoteInput,
  DeclineQuoteViaPortalInput,
  QuotePortalTokenInput,
  SendQuoteInput,
  UpdateQuoteInput,
} from "../quotes/schemas.js";
import { getQuoteByIdQuery, listQuotesQuery } from "../quotes/queries.js";
import {
  archiveQuoteCommand,
  createQuoteCommand,
  sendQuoteCommand,
  updateQuoteCommand,
} from "../quotes/commands.js";
import {
  acceptQuoteViaPortalCommand,
  declineQuoteViaPortalCommand,
  viewQuoteViaPortalCommand,
} from "../quotes/portal.js";
import {
  assertTradiePermission,
  requireTradieCtx,
  type CreateTradieRouterDeps,
  type TradieProcedureBuilder,
} from "./context.js";
import { assertJobVisible, getVisibleJobIdsQuery, resolveTradieAccessContext } from "../rbac/access-context.js";

export function createQuotesRouter<TProc>(deps: CreateTradieRouterDeps<TProc>) {
  return {
    list: deps.tenantProcedure
      .input(z.object({ status: z.string().optional() }).strict().optional())
      .query(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "jobs:read");
        const access = await resolveTradieAccessContext(c.db, c);
        const visibleJobIds = await getVisibleJobIdsQuery(c.db, access);
        const rows = await listQuotesQuery(c.db, c.tenantId, c.appId, input?.status);
        if (visibleJobIds === null) return rows;
        const allowed = new Set(visibleJobIds);
        return rows.filter((q: { jobId?: string | null }) => q.jobId && allowed.has(q.jobId));
      }),

    getById: deps.tenantProcedure
      .input(z.object({ id: z.string().uuid() }).strict())
      .query(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "jobs:read");
        const access = await resolveTradieAccessContext(c.db, c);
        const res = await getQuoteByIdQuery(c.db, c.tenantId, c.appId, input.id);
        if (res?.quote.jobId) {
          await assertJobVisible(c.db, access, res.quote.jobId);
        } else if (access.isAssignedOnly && res) {
          throw new Error("You do not have access to this quote.");
        }
        return res;
      }),

    create: deps.tenantProcedure
      .input(CreateQuoteInput)
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        const access = await resolveTradieAccessContext(c.db, c);
        if (!access.canSendQuotes) throw new Error("Insufficient permissions to create quotes.");
        if (input.jobId) await assertJobVisible(c.db, access, input.jobId);
        return createQuoteCommand(c.db, c, input);
      }),

    update: deps.tenantProcedure
      .input(UpdateQuoteInput)
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        const access = await resolveTradieAccessContext(c.db, c);
        if (!access.canSendQuotes) throw new Error("Insufficient permissions to update quotes.");
        return updateQuoteCommand(c.db, c, input);
      }),

    send: deps.tenantProcedure
      .input(SendQuoteInput)
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        const access = await resolveTradieAccessContext(c.db, c);
        if (!access.canSendQuotes) throw new Error("Insufficient permissions to send quotes.");
        return sendQuoteCommand(c.db, c, input.id, input.recipientEmail);
      }),

    archive: deps.tenantProcedure
      .input(z.object({ id: z.string().uuid() }).strict())
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "jobs:archive");
        return archiveQuoteCommand(c.db, c, input.id);
      }),
    revise: deps.tenantProcedure
      .input(z.object({ id: z.string().uuid() }).strict())
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        const access = await resolveTradieAccessContext(c.db, c);
        if (!access.canSendQuotes) throw new Error("Insufficient permissions to revise quotes.");
        return reviseQuoteCommand(c.db, c, input.id);
      }),
  };
}

export function createPortalQuoteRouter<TProc>(deps: {
  publicProcedure: TradieProcedureBuilder<TProc>;
}) {
  return {
    view: deps.publicProcedure
      .input(QuotePortalTokenInput)
      .query(async ({ ctx, input }) => viewQuoteViaPortalCommand(ctx.db, input.rawToken)),

    accept: deps.publicProcedure
      .input(AcceptQuoteViaPortalInput)
      .mutation(async ({ ctx, input }) => acceptQuoteViaPortalCommand(ctx.db, input)),

    decline: deps.publicProcedure
      .input(DeclineQuoteViaPortalInput)
      .mutation(async ({ ctx, input }) => declineQuoteViaPortalCommand(ctx.db, input)),

    requestChanges: deps.publicProcedure
      .input(z.object({ rawToken: z.string().min(1), note: z.string().min(1).max(2000) }).strict())
      .mutation(async ({ ctx, input }) => requestQuoteChangesViaPortalCommand(ctx.db, input.rawToken, input.note)),
  };
}
