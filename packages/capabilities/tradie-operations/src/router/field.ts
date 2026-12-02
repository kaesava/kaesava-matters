import { IdInput } from "../crm/schemas.js";
import {
  ApproveVariationInput,
  ArchiveMaterialUsageInput,
  AttachJobPhotoInput,
  CheckInVisitInput,
  CheckOutVisitInput,
  CreateVariationInput,
  DeleteTimeEntryInput,
  LogManualTimeEntryInput,
  LogMaterialUsageInput,
  SyncFieldMutationsInput,
  UpdateMaterialUsageInput,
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
import {
  archiveMaterialUsageCommand,
  attachJobPhotoCommand,
  logMaterialUsageCommand,
  updateMaterialUsageCommand,
} from "../field/materials-photos.js";
import { and, eq, isNull } from "drizzle-orm";
import { tmMaterialUsages } from "@kaesava/db/rings/tradie-matters";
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
      const hideCost = !access.canReadCostRates && res && res.source !== "RECEIPT_OCR" && !res.receiptFileNoteId;
      return hideCost ? { ...res, unitCostSnapshot: null } : res;
    }),
    updateMaterialUsage: deps.tenantProcedure.input(UpdateMaterialUsageInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:write");
      const access = await resolveTradieAccessContext(c.db, c);
      const [row] = await c.db
        .select({ jobId: tmMaterialUsages.jobId })
        .from(tmMaterialUsages)
        .where(and(eq(tmMaterialUsages.id, input.id), eq(tmMaterialUsages.tenantId, c.tenantId), isNull(tmMaterialUsages.archivedAt)))
        .limit(1);
      if (row) await assertJobVisible(c.db, access, row.jobId);
      const res = await updateMaterialUsageCommand(c.db, c, input, {
        isTradie: access.isTradie,
        canReadCostRates: access.canReadCostRates,
      });
      const hideCost = !access.canReadCostRates && res && res.source !== "RECEIPT_OCR" && !res.receiptFileNoteId;
      return hideCost ? { ...res, unitCostSnapshot: null } : res;
    }),
    archiveMaterialUsage: deps.tenantProcedure.input(ArchiveMaterialUsageInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:write");
      const access = await resolveTradieAccessContext(c.db, c);
      const [row] = await c.db
        .select({ jobId: tmMaterialUsages.jobId })
        .from(tmMaterialUsages)
        .where(and(eq(tmMaterialUsages.id, input.id), eq(tmMaterialUsages.tenantId, c.tenantId), isNull(tmMaterialUsages.archivedAt)))
        .limit(1);
      if (row) await assertJobVisible(c.db, access, row.jobId);
      return archiveMaterialUsageCommand(c.db, c, input.id, { isTradie: access.isTradie });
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
