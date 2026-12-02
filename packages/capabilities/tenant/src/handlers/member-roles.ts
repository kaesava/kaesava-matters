import { tenantUsers, tenants, DbOrTx } from "@kaesava/db/rings/capabilities";
import { eq, and, sql, isNull } from "drizzle-orm";
import { UpdateHouseholdMemberRoleCommandType, type TenantLifecycleHooks } from "@kaesava/types";

export function updateHouseholdMemberRoleHandler(
  db: DbOrTx,
  hooks?: TenantLifecycleHooks<DbOrTx>
) {
  return async (
    input: UpdateHouseholdMemberRoleCommandType,
    tenantId: string,
    callerUserId: string
  ) => {
    // 1. Verify caller is an active member with permission
    const [caller] = await db
      .select({ role: tenantUsers.role, appRole: tenantUsers.appRole })
      .from(tenantUsers)
      .where(
        and(
          eq(tenantUsers.tenantId, tenantId),
          eq(tenantUsers.userId, callerUserId),
          eq(tenantUsers.inviteStatus, "ACCEPTED"),
          isNull(tenantUsers.archivedAt)
        )
      )
      .limit(1);

    if (!caller) {
      throw new Error("Only household owners can change member roles.");
    }

    // 2. Find target member
    const memberFilter = input.memberId
      ? eq(tenantUsers.id, input.memberId)
      : input.targetUserId
      ? eq(tenantUsers.userId, input.targetUserId)
      : null;

    if (!memberFilter) {
      throw new Error("Target member ID or User ID is required.");
    }

    const [targetMember] = await db
      .select()
      .from(tenantUsers)
      .where(and(eq(tenantUsers.tenantId, tenantId), memberFilter, isNull(tenantUsers.archivedAt)))
      .limit(1);

    if (!targetMember) {
      throw new Error("Household member not found.");
    }

    const nextAppRole = input.newAppRole !== undefined ? input.newAppRole : targetMember.appRole;
    const canManage = hooks?.canManageMember
      ? hooks.canManageMember({
          callerRole: caller.role,
          callerAppRole: caller.appRole ?? null,
          targetRole: targetMember.role,
          targetAppRole: targetMember.appRole ?? null,
          nextRole: input.newRole,
          nextAppRole: nextAppRole ?? null,
        })
      : caller.role === "OWNER";
    if (!canManage) {
      throw new Error("Insufficient permissions to change this member's role.");
    }

    if (targetMember.role === input.newRole && targetMember.appRole === nextAppRole) {
      return { success: true, memberId: targetMember.id, newRole: input.newRole, newAppRole: nextAppRole };
    }

    const [tenantRow] = await db
      .select({ appId: tenants.appId })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);
    const appId = tenantRow?.appId ?? "";

    await hooks?.onBeforeMemberRoleChange?.({
      db,
      tenantId,
      appId,
      actorUserId: callerUserId,
      targetUserId: targetMember.userId ?? null,
      currentRole: targetMember.role,
      currentAppRole: targetMember.appRole ?? null,
      newRole: input.newRole,
      newAppRole: nextAppRole ?? null,
    });

    // 3. If demoting an OWNER to MEMBER or VIEWER, enforce that there is at least one other active owner
    if (input.newRole !== "OWNER" && targetMember.role === "OWNER") {
      const activeOwners = await db
        .select({ count: sql<number>`count(*)` })
        .from(tenantUsers)
        .where(
          and(
            eq(tenantUsers.tenantId, tenantId),
            eq(tenantUsers.role, "OWNER"),
            eq(tenantUsers.inviteStatus, "ACCEPTED"),
            isNull(tenantUsers.archivedAt)
          )
        );

      const ownerCount = Number(activeOwners[0]?.count ?? 0);
      if (ownerCount <= 1) {
        throw new Error("Cannot demote the sole owner. There must be at least one active owner in the household.");
      }
    }

    // 4. Update role and optional appRole
    const [updated] = await db
      .update(tenantUsers)
      .set({
        role: input.newRole,
        ...(input.newAppRole !== undefined ? { appRole: input.newAppRole } : {}),
        updatedAt: new Date(),
        updatedBy: callerUserId,
      })
      .where(eq(tenantUsers.id, targetMember.id))
      .returning();

    await hooks?.onMemberRoleChanged?.({
      db,
      tenantId,
      appId,
      actorUserId: callerUserId,
      targetUserId: updated.userId ?? null,
      newRole: updated.role,
      newAppRole: updated.appRole ?? null,
    });

    return {
      success: true,
      memberId: updated.id,
      userId: updated.userId,
      newRole: updated.role,
      newAppRole: updated.appRole,
    };
  };
}
