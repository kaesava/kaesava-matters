import { and, eq, gt, inArray, isNull } from "drizzle-orm";
import {
  chatMembers,
  deviceTokens,
  tenants,
  tmBusinessProfiles,
  tmJobVisitAssignees,
  tmJobVisits,
  tmTeamMemberProfiles,
  timeEntries,
  type DbOrTx,
} from "@kaesava/db/rings/tradie-matters";
import { evictTenantMembershipCache } from "@kaesava/core/trpc";
import type { TenantLifecycleHooks } from "@kaesava/types";
import {
  countTenantSeats,
  evaluateRoleChangeEntitlement,
  evaluateSeatEntitlement,
} from "../rbac/entitlements.js";
import { tradieRolePolicy, validateTradieRolePair } from "../rbac/policy.js";
import { getBusinessProfileQuery } from "./queries.js";
import { upsertBusinessProfileRow, upsertTeamMemberProfileCommand } from "./commands.js";
import {
  applyInvoiceLegalHoldOnTenantDelete,
  exportTradieTenantData,
  listTradieArchivedItems,
  restoreTradieArchivedItem,
} from "./lifecycle-data.js";

async function offboardMemberAssignments(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  targetUserId: string,
  actorUserId: string
): Promise<void> {
  const now = new Date();
  const checkedInVisits = await db
    .select({ id: tmJobVisits.id, jobId: tmJobVisits.jobId, actualCheckInAt: tmJobVisits.actualCheckInAt })
    .from(tmJobVisitAssignees)
    .innerJoin(tmJobVisits, eq(tmJobVisitAssignees.visitId, tmJobVisits.id))
    .where(
      and(
        eq(tmJobVisitAssignees.tenantId, tenantId),
        eq(tmJobVisitAssignees.userId, targetUserId),
        eq(tmJobVisits.status, "CHECKED_IN"),
        isNull(tmJobVisitAssignees.archivedAt),
        isNull(tmJobVisits.archivedAt)
      )
    );

  for (const visit of checkedInVisits) {
    await db
      .update(tmJobVisits)
      .set({ status: "COMPLETED", actualCheckOutAt: now, updatedAt: now, updatedBy: actorUserId })
      .where(and(eq(tmJobVisits.id, visit.id), eq(tmJobVisits.tenantId, tenantId)));
    const startedAt = visit.actualCheckInAt ?? now;
    const durationMinutes = Math.max(1, Math.round((now.getTime() - startedAt.getTime()) / 60000));
    await db.insert(timeEntries).values({
      entityType: "WORK_ORDER",
      entityId: visit.jobId,
      subEntityId: visit.id,
      userId: targetUserId,
      startedAt,
      endedAt: now,
      durationMinutes,
      isBillable: true,
      notes: "Auto clocked out on member offboarding",
      tenantId,
      appId,
      createdAt: now,
      createdBy: actorUserId,
      updatedAt: now,
      updatedBy: actorUserId,
    });
  }

  const futureVisits = await db
    .select({ id: tmJobVisits.id })
    .from(tmJobVisits)
    .where(and(eq(tmJobVisits.tenantId, tenantId), gt(tmJobVisits.scheduledStart, now), isNull(tmJobVisits.archivedAt)));

  if (futureVisits.length > 0) {
    await db
      .update(tmJobVisitAssignees)
      .set({ archivedAt: now, updatedAt: now, updatedBy: actorUserId })
      .where(
        and(
          eq(tmJobVisitAssignees.tenantId, tenantId),
          eq(tmJobVisitAssignees.userId, targetUserId),
          inArray(tmJobVisitAssignees.visitId, futureVisits.map((v) => v.id)),
          isNull(tmJobVisitAssignees.archivedAt)
        )
      );
  }

  await Promise.all([
    db
      .delete(chatMembers)
      .where(and(eq(chatMembers.tenantId, tenantId), eq(chatMembers.userId, targetUserId))),
    db
      .delete(deviceTokens)
      .where(and(eq(deviceTokens.tenantId, tenantId), eq(deviceTokens.userId, targetUserId))),
  ]);
  evictTenantMembershipCache(targetUserId);
}

async function archiveMemberProfile(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  targetUserId: string,
  actorUserId: string
): Promise<void> {
  const now = new Date();
  await db
    .update(tmTeamMemberProfiles)
    .set({ archivedAt: now, archivedBy: actorUserId, updatedAt: now, updatedBy: actorUserId })
    .where(
      and(
        eq(tmTeamMemberProfiles.tenantId, tenantId),
        eq(tmTeamMemberProfiles.appId, appId),
        eq(tmTeamMemberProfiles.userId, targetUserId),
        isNull(tmTeamMemberProfiles.archivedAt)
      )
    );
}

async function archiveTenantProfiles(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  actorUserId: string
): Promise<void> {
  const now = new Date();
  await db
    .update(tmBusinessProfiles)
    .set({ archivedAt: now, archivedBy: actorUserId, updatedAt: now, updatedBy: actorUserId })
    .where(
      and(
        eq(tmBusinessProfiles.tenantId, tenantId),
        eq(tmBusinessProfiles.appId, appId),
        isNull(tmBusinessProfiles.archivedAt)
      )
    );
  await db
    .update(tmTeamMemberProfiles)
    .set({ archivedAt: now, archivedBy: actorUserId, updatedAt: now, updatedBy: actorUserId })
    .where(
      and(
        eq(tmTeamMemberProfiles.tenantId, tenantId),
        eq(tmTeamMemberProfiles.appId, appId),
        isNull(tmTeamMemberProfiles.archivedAt)
      )
    );
}

export function createTradieTenantLifecycleHooks(): TenantLifecycleHooks<DbOrTx> {
  return {
    async onTenantCreated({ db, tenantId, appId, userId }) {
      await upsertBusinessProfileRow(db, { tenantId, appId, userId }, {});
      await upsertTeamMemberProfileCommand(
        db,
        { tenantId, appId, actorUserId: userId },
        { userId, isFieldActive: true }
      );
    },
    async onSetupCancelled({ db, tenantId, appId, userId }) {
      await upsertBusinessProfileRow(db, { tenantId, appId, userId }, {});
    },
    async onEnrichTenantDetails({ db, tenantId, appId }) {
      const businessProfile = await getBusinessProfileQuery(db, tenantId, appId);
      return { businessProfile };
    },
    canManageTenant({ role, appRole }) {
      return tradieRolePolicy.can(role, appRole, "business:write");
    },
    canManageMember({ callerRole, callerAppRole, targetRole, targetAppRole, nextRole, nextAppRole }) {
      if (!tradieRolePolicy.canManageRole(callerRole, callerAppRole, targetRole, targetAppRole)) {
        return false;
      }
      if (nextRole !== undefined || nextAppRole !== undefined) {
        return tradieRolePolicy.canManageRole(callerRole, callerAppRole, nextRole, nextAppRole);
      }
      return true;
    },
    async onBeforeMemberInvite({ db, tenantId, role, appRole }) {
      validateTradieRolePair(role, appRole);
      const [tenant] = await db
        .select({ planType: tenants.planType })
        .from(tenants)
        .where(eq(tenants.id, tenantId))
        .limit(1);
      const counts = await countTenantSeats(db, tenantId);
      const check = evaluateSeatEntitlement({
        planType: tenant?.planType,
        activeMemberSeats: counts.activeMemberSeats,
        freeViewerSeats: counts.freeViewerSeats,
        targetBaseRole: role === "VIEWER" ? "VIEWER" : role === "OWNER" ? "OWNER" : "MEMBER",
        targetAppRole: appRole,
      });
      if (!check.allowed) throw new Error(check.reason ?? "Seat limit reached.");
    },
    async onBeforeMemberRoleChange({ db, tenantId, currentRole, currentAppRole, newRole, newAppRole }) {
      validateTradieRolePair(newRole, newAppRole);
      const [tenant] = await db
        .select({ planType: tenants.planType })
        .from(tenants)
        .where(eq(tenants.id, tenantId))
        .limit(1);
      const counts = await countTenantSeats(db, tenantId);
      const check = evaluateRoleChangeEntitlement({
        planType: tenant?.planType,
        activeMemberSeats: counts.activeMemberSeats,
        freeViewerSeats: counts.freeViewerSeats,
        currentBaseRole: currentRole,
        currentAppRole,
        nextBaseRole: newRole,
        nextAppRole: newAppRole,
      });
      if (!check.allowed) throw new Error(check.reason ?? "Seat limit reached.");
    },
    async onMemberRoleChanged({ targetUserId }) {
      if (targetUserId) {
        evictTenantMembershipCache(targetUserId);
      }
    },
    async onMemberJoined({ db, tenantId, appId, userId }) {
      await upsertTeamMemberProfileCommand(
        db,
        { tenantId, appId, actorUserId: userId },
        { userId, isFieldActive: true }
      );
    },
    async onMemberRemoved({ db, tenantId, appId, userId, removedUserId }) {
      await archiveMemberProfile(db, tenantId, appId, removedUserId, userId);
      await offboardMemberAssignments(db, tenantId, appId, removedUserId, userId);
    },
    async onMemberLeft({ db, tenantId, appId, userId }) {
      await archiveMemberProfile(db, tenantId, appId, userId, userId);
      await offboardMemberAssignments(db, tenantId, appId, userId, userId);
    },
    async onTenantDeleting({ db, tenantId, appId, userId }) {
      await applyInvoiceLegalHoldOnTenantDelete(db, tenantId, appId, userId);
      await archiveTenantProfiles(db, tenantId, appId, userId);
    },
    async onListArchivedItems({ db, tenantId, appId }) {
      return listTradieArchivedItems(db, tenantId, appId);
    },
    async onRestoreArchivedItem({ db, tenantId, appId, userId, itemId, itemType }) {
      return restoreTradieArchivedItem(db, tenantId, appId, userId, itemId, itemType);
    },
    async onExportTenantData({ db, tenantId, appId }) {
      return exportTradieTenantData(db, tenantId, appId);
    },
  };
}
