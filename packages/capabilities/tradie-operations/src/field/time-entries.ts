import { and, eq, isNull } from "drizzle-orm";
import {
  archiveTimeEntryCommand,
  createTimeEntryCommand,
  updateTimeEntryCommand as ring2UpdateTimeEntryCommand,
} from "@kaesava/capability-timesheets";
import { timeEntries, tmJobVisits, type DbOrTx } from "@kaesava/db/rings/tradie-matters";
import { tradieRolePolicy } from "../rbac/policy.js";
import type {
  DeleteTimeEntryInputType,
  LogManualTimeEntryInputType,
  UpdateTimeEntryInputType,
} from "./schemas.js";
import { resolveRateSnapshots } from "./timers.js";

export interface TimeEntryActor {
  tenantId: string;
  appId: string;
  userId: string;
  role: string | null;
  appRole?: string | null;
}

async function assertVisitBelongsToJob(
  db: DbOrTx,
  tenantId: string,
  jobId: string | null | undefined,
  visitId: string | null | undefined
) {
  if (!visitId) return;
  if (!jobId) throw new Error("A job must be selected when linking a visit.");
  const [visit] = await db
    .select({ id: tmJobVisits.id })
    .from(tmJobVisits)
    .where(
      and(
        eq(tmJobVisits.id, visitId),
        eq(tmJobVisits.jobId, jobId),
        eq(tmJobVisits.tenantId, tenantId),
        isNull(tmJobVisits.archivedAt)
      )
    )
    .limit(1);
  if (!visit) throw new Error("Visit does not belong to the selected job.");
}

export async function logManualTimeEntryCommand(
  db: DbOrTx,
  actor: TimeEntryActor,
  input: LogManualTimeEntryInputType
) {
  const canWriteAll = tradieRolePolicy.can(actor.role, actor.appRole, "timesheets:write_all");
  const targetUserId = input.targetUserId ?? actor.userId;
  if (targetUserId !== actor.userId && !canWriteAll) {
    throw new Error("You can only log time entries for yourself.");
  }
  await assertVisitBelongsToJob(db, actor.tenantId, input.jobId, input.visitId);
  const rates = await resolveRateSnapshots(db, {
    tenantId: actor.tenantId,
    appId: actor.appId,
    userId: targetUserId,
  });

  const { entry, hasOverlap } = await createTimeEntryCommand(db, actor, {
    entityType: "WORK_ORDER",
    entityId: input.jobId ?? null,
    subEntityId: input.visitId ?? null,
    targetUserId,
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    durationMinutes: 0,
    breakMinutes: input.breakMinutes,
    isBillable: input.jobId ? input.isBillable : false,
    hourlyCostSnapshot: rates.hourlyCostSnapshot,
    hourlyChargeSnapshot: rates.hourlyChargeSnapshot,
    notes: input.notes ?? null,
  });
  return { ...entry, hasOverlap };
}

export async function updateTimeEntryCommand(
  db: DbOrTx,
  actor: TimeEntryActor,
  input: UpdateTimeEntryInputType
) {
  const [existing] = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.id, input.id),
        eq(timeEntries.tenantId, actor.tenantId),
        eq(timeEntries.appId, actor.appId),
        isNull(timeEntries.archivedAt)
      )
    )
    .limit(1);
  if (!existing) throw new Error("Time entry not found.");

  const canWriteAll = tradieRolePolicy.can(actor.role, actor.appRole, "timesheets:write_all");
  const isOwner = (actor.role ?? "").toUpperCase() === "OWNER";
  if (existing.userId !== actor.userId && !canWriteAll) {
    throw new Error("You can only edit your own time entries.");
  }
  if (input.targetUserId && input.targetUserId !== existing.userId && !canWriteAll) {
    throw new Error("You cannot reassign time entries to another worker.");
  }
  if (existing.status === "APPROVED" && !canWriteAll) {
    throw new Error("Approved time entries cannot be edited.");
  }

  const nextJobId = input.jobId !== undefined ? input.jobId : existing.entityId;
  await assertVisitBelongsToJob(db, actor.tenantId, nextJobId, input.visitId);

  const targetUserId = input.targetUserId ?? existing.userId;
  const rates =
    targetUserId !== existing.userId
      ? await resolveRateSnapshots(db, { tenantId: actor.tenantId, appId: actor.appId, userId: targetUserId })
      : undefined;

  const { entry, hasOverlap } = await ring2UpdateTimeEntryCommand(
    db,
    actor,
    {
      id: input.id,
      ...(input.jobId !== undefined ? { entityId: input.jobId } : {}),
      ...(input.visitId !== undefined ? { subEntityId: input.visitId } : {}),
      targetUserId,
      startedAt: input.startedAt,
      endedAt: input.endedAt,
      breakMinutes: input.breakMinutes,
      isBillable: nextJobId ? input.isBillable : false,
      ...(rates ? rates : {}),
      notes: input.notes ?? null,
    },
    { canForceEditInvoiced: isOwner }
  );
  return { ...entry, hasOverlap };
}

export async function deleteTimeEntryCommand(
  db: DbOrTx,
  actor: TimeEntryActor,
  input: DeleteTimeEntryInputType
) {
  const [existing] = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.id, input.id),
        eq(timeEntries.tenantId, actor.tenantId),
        eq(timeEntries.appId, actor.appId),
        isNull(timeEntries.archivedAt)
      )
    )
    .limit(1);
  if (!existing) throw new Error("Time entry not found.");

  const canWriteAll = tradieRolePolicy.can(actor.role, actor.appRole, "timesheets:write_all");
  const isOwner = (actor.role ?? "").toUpperCase() === "OWNER";
  if (existing.userId !== actor.userId && !canWriteAll) {
    throw new Error("You can only delete your own time entries.");
  }
  if (existing.status === "APPROVED" && !canWriteAll) {
    throw new Error("Approved time entries cannot be deleted.");
  }

  return archiveTimeEntryCommand(db, actor, existing.id, { canForceEditInvoiced: isOwner });
}
