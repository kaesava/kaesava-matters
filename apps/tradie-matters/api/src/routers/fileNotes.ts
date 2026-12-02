import { TRPCError } from "@trpc/server";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { tmJobAttachments } from "@kaesava/db/rings/tradie-matters";
import { fileNotesProcedures } from "@kaesava/capability-file-notes/router";
import {
  getVisibleJobIdsQuery,
  resolveTradieAccessContext,
  tradieRolePolicy,
} from "@tradie-matters/capability-operations";
import { privateTenantProcedure, requiresWriteAccess, router } from "../trpc/trpc.js";

async function getVisibleFileNoteIds(
  db: Parameters<typeof resolveTradieAccessContext>[0],
  ctx: { tenantId: string; appId: string; userId: string; role: string | null; appRole: string | null }
): Promise<Set<string> | null> {
  const access = await resolveTradieAccessContext(db, ctx);
  const visibleJobIds = await getVisibleJobIdsQuery(db, access);
  if (visibleJobIds === null) return null;
  if (visibleJobIds.length === 0) return new Set();
  const attachments = await db
    .select({ fileNoteId: tmJobAttachments.fileNoteId })
    .from(tmJobAttachments)
    .where(
      and(
        eq(tmJobAttachments.tenantId, ctx.tenantId),
        eq(tmJobAttachments.appId, ctx.appId),
        inArray(tmJobAttachments.jobId, visibleJobIds),
        isNull(tmJobAttachments.archivedAt)
      )
    );
  return new Set(attachments.map((a) => a.fileNoteId));
}

export const fileNotesRouter = router({
  createPreSignedUrl: privateTenantProcedure
    .input(fileNotesProcedures.createPreSignedUrl.input)
    .mutation(async ({ ctx, input }) => {
      requiresWriteAccess(ctx);
      return fileNotesProcedures.createPreSignedUrl.execute(
        ctx.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, appId: ctx.appId },
        input
      );
    }),

  create: privateTenantProcedure
    .input(fileNotesProcedures.create.input)
    .output(fileNotesProcedures.create.output)
    .mutation(async ({ ctx, input }) => {
      requiresWriteAccess(ctx);
      return fileNotesProcedures.create.execute(
        ctx.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, appId: ctx.appId },
        input
      );
    }),

  list: privateTenantProcedure
    .input(fileNotesProcedures.list.input)
    .output(fileNotesProcedures.list.output)
    .query(async ({ ctx, input }) => {
      const items = await fileNotesProcedures.list.execute(
        ctx.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, appId: ctx.appId },
        input
      );
      const visibleIds = await getVisibleFileNoteIds(ctx.db, ctx);
      return visibleIds ? items.filter((item) => visibleIds.has(item.id)) : items;
    }),

  getDownloadUrl: privateTenantProcedure
    .input(fileNotesProcedures.getDownloadUrl.input)
    .query(async ({ ctx, input }) => {
      const visibleIds = await getVisibleFileNoteIds(ctx.db, ctx);
      if (visibleIds && !visibleIds.has(input.id)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "You do not have access to this file." });
      }
      return fileNotesProcedures.getDownloadUrl.execute(
        ctx.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, appId: ctx.appId },
        input.id
      );
    }),

  updateComment: privateTenantProcedure
    .input(fileNotesProcedures.updateComment.input)
    .output(fileNotesProcedures.updateComment.output)
    .mutation(async ({ ctx, input }) => {
      requiresWriteAccess(ctx);
      return fileNotesProcedures.updateComment.execute(
        ctx.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, appId: ctx.appId },
        input
      );
    }),

  archive: privateTenantProcedure
    .input(fileNotesProcedures.archive.input)
    .mutation(async ({ ctx, input }) => {
      requiresWriteAccess(ctx);
      if (!tradieRolePolicy.can(ctx.role, ctx.appRole, "files:archive")) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Only owners and admins can archive files." });
      }
      return fileNotesProcedures.archive.execute(
        ctx.db,
        { tenantId: ctx.tenantId, userId: ctx.userId, appId: ctx.appId },
        input.id
      );
    }),

  getStorageQuota: privateTenantProcedure
    .output(fileNotesProcedures.getStorageQuota.output)
    .query(async ({ ctx }) => {
      return fileNotesProcedures.getStorageQuota.execute(ctx.db, {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        appId: ctx.appId,
      });
    }),
});
