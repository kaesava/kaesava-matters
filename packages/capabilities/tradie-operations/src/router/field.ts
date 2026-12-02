import { IdInput } from "../crm/schemas.js";
import {
  ApproveVariationInput,
  AttachJobPhotoInput,
  CheckInVisitInput,
  CheckOutVisitInput,
  CreateVariationInput,
  DeleteTimeEntryInput,
  LogManualTimeEntryInput,
  LogMaterialUsageInput,
  SyncFieldMutationsInput,
  UpdateTimeEntryInput,
} from "../field/schemas.js";
import {
  deleteTimeEntryCommand,
  logManualTimeEntryCommand,
  updateTimeEntryCommand,
} from "../field/time-entries.js";
import {
  checkInVisitCommand,
  checkOutVisitCommand,
  listTimeEntriesQuery,
} from "../field/timers.js";
import { approveVariationCommand, createVariationCommand } from "../field/variations.js";
import { attachJobPhotoCommand, logMaterialUsageCommand } from "../field/materials-photos.js";
import { syncFieldMutationsCommand } from "../field/sync.js";
import { assertTradiePermission, requireTradieCtx, type CreateTradieRouterDeps } from "./context.js";
import { assertJobVisible, assertVisitVisible, resolveTradieAccessContext } from "../rbac/access-context.js";
import { tradieRolePolicy } from "../rbac/policy.js";

export function createFieldRouter<TProc>(deps: CreateTradieRouterDeps<TProc>) {
  return {
    checkInVisit: deps.tenantProcedure.input(CheckInVisitInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "timesheets:write");
      const access = await resolveTradieAccessContext(c.db, c);
      await assertVisitVisible(c.db, access, input.visitId);
      return checkInVisitCommand(c.db, c, input);
    }),
    checkOutVisit: deps.tenantProcedure.input(CheckOutVisitInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "timesheets:write");
      const access = await resolveTradieAccessContext(c.db, c);
      await assertVisitVisible(c.db, access, input.visitId);
      const res = await checkOutVisitCommand(c.db, c, input);
      if (!access.canReadCostRates && res.timeEntry) {
        return { ...res, timeEntry: { ...res.timeEntry, hourlyCostSnapshot: null } };
      }
      return res;
    }),
    listTimeEntries: deps.tenantProcedure.input(IdInput).query(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:read");
      const access = await resolveTradieAccessContext(c.db, c);
      await assertJobVisible(c.db, access, input.id);
      const rows = await listTimeEntriesQuery(c.db, c.tenantId, c.appId, input.id);
      const scoped = access.isTradie ? rows.filter((r) => r.userId === c.userId) : rows;
      return access.canReadCostRates ? scoped : scoped.map((r) => ({ ...r, hourlyCostSnapshot: null }));
    }),
    logManualTime: deps.tenantProcedure.input(LogManualTimeEntryInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "timesheets:write");
      if (input.jobId) {
        const access = await resolveTradieAccessContext(c.db, c);
        await assertJobVisible(c.db, access, input.jobId);
      }
      return logManualTimeEntryCommand(c.db, c, input);
    }),
    updateTimeEntry: deps.tenantProcedure.input(UpdateTimeEntryInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "timesheets:write");
      return updateTimeEntryCommand(c.db, c, input);
    }),
    deleteTimeEntry: deps.tenantProcedure.input(DeleteTimeEntryInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "timesheets:write");
      return deleteTimeEntryCommand(c.db, c, input);
    }),
    createVariation: deps.tenantProcedure.input(CreateVariationInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:write");
      const access = await resolveTradieAccessContext(c.db, c);
      await assertJobVisible(c.db, access, input.jobId);
      return createVariationCommand(c.db, c, input);
    }),
    approveVariation: deps.tenantProcedure.input(ApproveVariationInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:write");
      if (!tradieRolePolicy.can(c.role, c.appRole, "variations:approve") && !input.approvedByName.trim()) {
        throw new Error("Customer approval name is required for field variation approval.");
      }
      return approveVariationCommand(c.db, c, input);
    }),
    logMaterialUsage: deps.tenantProcedure.input(LogMaterialUsageInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:write");
      const access = await resolveTradieAccessContext(c.db, c);
      await assertJobVisible(c.db, access, input.jobId);
      const res = await logMaterialUsageCommand(c.db, c, input);
      return !access.canReadCostRates && res ? { ...res, unitCostSnapshot: null } : res;
    }),
    attachJobPhoto: deps.tenantProcedure.input(AttachJobPhotoInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:write");
      const access = await resolveTradieAccessContext(c.db, c);
      await assertJobVisible(c.db, access, input.jobId);
      return attachJobPhotoCommand(c.db, c, input);
    }),
    syncMutations: deps.tenantProcedure.input(SyncFieldMutationsInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "timesheets:write");
      const access = await resolveTradieAccessContext(c.db, c);
      for (const m of input.mutations) {
        if (m.kind === "CHECK_IN" || m.kind === "CHECK_OUT") {
          await assertVisitVisible(c.db, access, m.payload.visitId);
        } else {
          await assertJobVisible(c.db, access, m.payload.jobId);
        }
      }
      return syncFieldMutationsCommand(c.db, c, input);
    }),
  };
}
