import { z } from "zod";
import { exportActivityCsvRowsQuery, listActivityQuery } from "../activity/queries.js";
import { exportActivityInputSchema, listActivityInputSchema } from "../activity/schemas.js";
import { resolveTradieAccessContext } from "../rbac/access-context.js";
import { buildAccountantExportPackQuery } from "../pulse/export-pack.js";
import { getJobMarginQuery, getWeeklyPaydayCashPulseQuery } from "../pulse/queries.js";
import { approveTimesheetCommand, listTimesheetsQuery } from "../pulse/timesheets.js";
import {
  assertTradiePermission,
  requireTradieCtx,
  type CreateTradieRouterDeps,
} from "./context.js";

export function createTimesheetsRouter<TProc>(deps: CreateTradieRouterDeps<TProc>) {
  return {
    list: deps.tenantProcedure
      .input(z.object({ jobId: z.string().uuid().optional() }).strict().optional())
      .query(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "jobs:read");
        const access = await resolveTradieAccessContext(c.db, c);
        const rows = await listTimesheetsQuery(
          c.db,
          c.tenantId,
          c.appId,
          input?.jobId,
          access.isTradie ? c.userId : undefined
        );
        return access.canReadCostRates
          ? rows
          : rows.map((r) => ({ ...r, entry: { ...r.entry, hourlyCostSnapshot: null } }));
      }),

    approve: deps.tenantProcedure
      .input(
        z
          .object({
            entryId: z.string().uuid(),
            isBillable: z.boolean(),
            durationMinutes: z.number().int().nonnegative().optional(),
            notes: z.string().max(1000).optional(),
          })
          .strict()
      )
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "timesheets:approve");
        return approveTimesheetCommand(c.db, c, input);
      }),
  };
}

export function createActivityRouter<TProc>(deps: CreateTradieRouterDeps<TProc>) {
  return {
    list: deps.tenantProcedure
      .input(listActivityInputSchema.optional())
      .query(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "invoices:read");
        const access = await resolveTradieAccessContext(c.db, c);
        return listActivityQuery(c.db, c.tenantId, c.appId, input ?? {}, {
          canReadCostRates: access.canReadCostRates,
        });
      }),

    exportRows: deps.tenantProcedure
      .input(exportActivityInputSchema.optional())
      .query(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "invoices:read");
        const access = await resolveTradieAccessContext(c.db, c);
        return exportActivityCsvRowsQuery(c.db, c.tenantId, c.appId, input ?? {}, {
          canReadCostRates: access.canReadCostRates,
        });
      }),
  };
}

export function createPulseRouter<TProc>(deps: CreateTradieRouterDeps<TProc>) {
  return {
    getJobMargin: deps.tenantProcedure
      .input(
        z
          .object({
            jobId: z.string().uuid(),
          })
          .strict()
      )
      .query(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "jobs:read");
        const access = await resolveTradieAccessContext(c.db, c);
        return getJobMarginQuery(c.db, {
          tenantId: c.tenantId,
          appId: c.appId,
          jobId: input.jobId,
          callerBaseRole: c.role,
          callerAppRole: c.appRole,
          canViewMargins: access.canReadCostRates,
        });
      }),

    getWeeklyPaydayCashPulse: deps.tenantProcedure.query(async ({ ctx }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "reports:read");
      return getWeeklyPaydayCashPulseQuery(c.db, c.tenantId, c.appId);
    }),

    exportAccountantPack: deps.tenantProcedure.query(async ({ ctx }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "reports:read");
      return buildAccountantExportPackQuery(c.db, c.tenantId, c.appId);
    }),
  };
}
