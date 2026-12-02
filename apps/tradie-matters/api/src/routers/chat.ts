import { TRPCError, type AnyProcedure } from "@trpc/server";
import { and, eq, isNull } from "drizzle-orm";
import { chatRooms } from "@kaesava/db/rings/tradie-matters";
import { createChatRouter, type ChatProcedureBuilder } from "@kaesava/capability-chat/router";
import { assertJobVisible, resolveTradieAccessContext } from "@tradie-matters/capability-operations";
import { inngest } from "../inngest/client.js";
import { writableTenantProcedure } from "../trpc/trpc.js";

const proc = writableTenantProcedure as unknown as ChatProcedureBuilder<AnyProcedure>;

export const chatRouter = createChatRouter<AnyProcedure>({
  tenantProcedure: proc,
  async onRoomAccessGuard(ctx, input) {
    const rawCtx = ctx as {
      db: Parameters<typeof resolveTradieAccessContext>[0];
      tenantId?: string | null;
      appId?: string;
      userId?: string;
      role?: string | null;
      appRole?: string | null;
    };
    if (!rawCtx.tenantId || !rawCtx.appId || !rawCtx.userId) return;
    const access = await resolveTradieAccessContext(rawCtx.db, {
      tenantId: rawCtx.tenantId,
      appId: rawCtx.appId,
      userId: rawCtx.userId,
      role: rawCtx.role,
      appRole: rawCtx.appRole,
    });
    if (!access.isAssignedOnly) return;
    let jobId = input.entityType === "JOB" ? input.entityId : undefined;
    if (!jobId && input.roomId) {
      const [room] = await rawCtx.db
        .select({ entityType: chatRooms.entityType, entityId: chatRooms.entityId })
        .from(chatRooms)
        .where(and(eq(chatRooms.id, input.roomId), eq(chatRooms.tenantId, rawCtx.tenantId), isNull(chatRooms.archivedAt)))
        .limit(1);
      if (room?.entityType === "JOB") jobId = room.entityId;
    }
    if (jobId) {
      await assertJobVisible(rawCtx.db, access, jobId).catch(() => {
        throw new TRPCError({ code: "FORBIDDEN", message: "You do not have access to this job chat." });
      });
    }
  },
  onMentionUsers: async ({ tenantId, roomId, mentionedUserIds, body }) => {
    for (const userId of mentionedUserIds) {
      await inngest
        .send({
          name: "notification/send-push",
          data: {
            userId,
            tenantId,
            title: "You were mentioned in chat",
            body: body.slice(0, 120),
            data: { roomId, route: "/(app)/jobs/" + roomId },
          },
        })
        .catch(() => undefined);
    }
  },
});
