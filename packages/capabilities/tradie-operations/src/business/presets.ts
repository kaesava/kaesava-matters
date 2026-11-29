import { and, eq } from "drizzle-orm";
import { tmBusinessProfiles, type DbOrTx } from "@kaesava/db/rings/tradie-matters";
import type { TradieWorkflowPreset } from "@kaesava/types/platform";

export interface WorkflowPresetDefaults {
  preset: TradieWorkflowPreset;
  requireTimesheetApproval: boolean;
  autoSyncSingleVisit: boolean;
}

export const TRADIE_WORKFLOW_PRESETS: Record<TradieWorkflowPreset, WorkflowPresetDefaults> = {
  QUICK_SERVICE: {
    preset: "QUICK_SERVICE",
    requireTimesheetApproval: false,
    autoSyncSingleVisit: true,
  },
  SERVICE_CREW: {
    preset: "SERVICE_CREW",
    requireTimesheetApproval: true,
    autoSyncSingleVisit: true,
  },
  QUOTED_PROJECTS: {
    preset: "QUOTED_PROJECTS",
    requireTimesheetApproval: true,
    autoSyncSingleVisit: false,
  },
};

export async function applyWorkflowPresetCommand(
  db: DbOrTx,
  ctx: { tenantId: string; appId: string; userId: string },
  preset: TradieWorkflowPreset
) {
  const defaults = TRADIE_WORKFLOW_PRESETS[preset];
  const now = new Date();
  const [updated] = await db
    .update(tmBusinessProfiles)
    .set({
      workflowPreset: defaults.preset,
      requireTimesheetApproval: defaults.requireTimesheetApproval,
      autoSyncSingleVisit: defaults.autoSyncSingleVisit,
      updatedAt: now,
      updatedBy: ctx.userId,
    })
    .where(and(eq(tmBusinessProfiles.tenantId, ctx.tenantId), eq(tmBusinessProfiles.appId, ctx.appId)))
    .returning();
  if (!updated) throw new Error("Business profile not found.");
  return updated;
}
