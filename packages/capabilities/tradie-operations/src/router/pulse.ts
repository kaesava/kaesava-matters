import { z } from "zod";
import {
  BulkApproveTimeEntriesInput,
  StartTimerInput,
  StopTimerInput,
  bulkApproveTimeEntriesCommand,
  setTimeEntryBillableCommand,
  startTimerCommand,
  stopTimerCommand,
  transitionTimeEntryCommand,
} from "@kaesava/capability-timesheets";
import { exportActivityCsvRowsQuery, listActivityQuery } from "../activity/queries.js";
import { exportActivityInputSchema, listActivityInputSchema } from "../activity/schemas.js";
import { DeleteTimeEntryInput, LogManualTimeEntryInput, UpdateTimeEntryInput } from "../field/schemas.js";
import { deleteTimeEntryCommand, logManualTimeEntryCommand, updateTimeEntryCommand } from "../field/time-entries.js";
import { resolveRateSnapshots } from "../field/timers.js";
import { assertJobVisible, resolveTradieAccessContext } from "../rbac/access-context.js";
import { buildAccountantExportPackQuery } from "../pulse/export-pack.js";
import { getJobMarginQuery, getWeeklyPaydayCashPulseQuery } from "../pulse/queries.js";
import {
  exportTimesheetsCsvQuery,
  getTimesheetPeriodSummaryQuery,
  listTimesheetsQuery,
} from "../pulse/timesheets.js";
import { tradieRolePolicy } from "../rbac/policy.js";
import {
  assertTradiePermission,
  requireTradieCtx,
  type CreateTradieRouterDeps,
} from "./context.js";
import type { DbOrTx } from "@kaesava/db/rings/tradie-matters";

const TimesheetsFilterInput = z
  .object({
    jobId: z.string().uuid().optional(),
    userId: z.string().uuid().optional(),
    status: z.string().max(24).optional(),
    isBillable: z.boolean().optional(),
    invoiced: z.boolean().optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
  })
  .strict();

export interface TimesheetsRouterExtraDeps {
  onPushToPayroll?: (
    ctx: { db: DbOrTx; tenantId: string; appId: string; userId: string; env?: Record<string, string | undefined> },
    input: {
      provider: "XERO" | "MYOB" | "QBO";
      weekStart: string;
      weekEnd: string;
      paydaySuperRatePct?: number;
      workers: Array<{ workerUserId: string; workerName: string; hoursWorked: number; entryIds: string[] }>;
    }
  ) => Promise<{ pushedWorkers: number; pushedEntries: number }>;
}

export function createTimesheetsRouter<TProc>(
  deps: CreateTradieRouterDeps<TProc> & TimesheetsRouterExtraDeps
) {
  return {
    list: deps.tenantProcedure
      .input(TimesheetsFilterInput.optional())
      .query(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "timesheets:read_own");
        const access = await resolveTradieAccessContext(c.db, c);
        const rows = await listTimesheetsQuery(c.db, c.tenantId, c.appId, {
          ...input,
          onlyUserId: access.isTradie ? c.userId : undefined,
        });
        return access.canReadCostRates
          ? rows
          : rows.map((r) => ({ ...r, entry: { ...r.entry, hourlyCostSnapshot: null } }));
      }),

    getPeriodSummary: deps.tenantProcedure
      .input(TimesheetsFilterInput.optional())
      .query(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "timesheets:read_own");
        const access = await resolveTradieAccessContext(c.db, c);
        return getTimesheetPeriodSummaryQuery(
          c.db,
          c.tenantId,
          c.appId,
          { ...input, onlyUserId: access.isTradie ? c.userId : undefined },
          access.canReadCostRates,
          c.userId
        );
      }),

    create: deps.tenantProcedure.input(LogManualTimeEntryInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "timesheets:write_own");
      if (input.jobId) {
        const access = await resolveTradieAccessContext(c.db, c);
        await assertJobVisible(c.db, access, input.jobId);
      }
      return logManualTimeEntryCommand(c.db, c, input);
    }),

    update: deps.tenantProcedure.input(UpdateTimeEntryInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "timesheets:write_own");
      return updateTimeEntryCommand(c.db, c, input);
    }),

    archive: deps.tenantProcedure.input(DeleteTimeEntryInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "timesheets:write_own");
      return deleteTimeEntryCommand(c.db, c, input);
    }),

    startTimer: deps.tenantProcedure.input(StartTimerInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "timesheets:write_own");
      if (input.entityId) {
        const access = await resolveTradieAccessContext(c.db, c);
        await assertJobVisible(c.db, access, input.entityId);
      }
      const rates = await resolveRateSnapshots(c.db, c);
      return startTimerCommand(c.db, c, { ...input, ...rates });
    }),

    stopTimer: deps.tenantProcedure.input(StopTimerInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "timesheets:write_own");
      return stopTimerCommand(c.db, c, input, {
        canStopOthers: tradieRolePolicy.can(c.role, c.appRole, "timesheets:write_all"),
      });
    }),

    approve: deps.tenantProcedure
      .input(z.object({ entryId: z.string().uuid() }).strict())
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "timesheets:approve");
        const res = await transitionTimeEntryCommand(c.db, c, input.entryId, "APPROVED");
        return res.entry;
      }),

    reject: deps.tenantProcedure
      .input(z.object({ entryId: z.string().uuid(), rejectionReason: z.string().max(1000).nullable().optional() }).strict())
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "timesheets:approve");
        const res = await transitionTimeEntryCommand(c.db, c, input.entryId, "REJECTED", undefined, input.rejectionReason);
        return res.entry;
      }),

    unapprove: deps.tenantProcedure
      .input(z.object({ entryId: z.string().uuid() }).strict())
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "timesheets:approve");
        const res = await transitionTimeEntryCommand(c.db, c, input.entryId, "LOGGED");
        return res.entry;
      }),

    bulkApprove: deps.tenantProcedure.input(BulkApproveTimeEntriesInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "timesheets:approve");
      return bulkApproveTimeEntriesCommand(c.db, c, input.ids);
    }),

    setBillable: deps.tenantProcedure
      .input(z.object({ entryId: z.string().uuid(), isBillable: z.boolean() }).strict())
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "timesheets:approve");
        const isOwner = (c.role ?? "").toUpperCase() === "OWNER";
        return setTimeEntryBillableCommand(c.db, c, input.entryId, input.isBillable, { canForceEditInvoiced: isOwner });
      }),

    exportCsv: deps.tenantProcedure.input(TimesheetsFilterInput.optional()).query(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "timesheets:export_payroll");
      const access = await resolveTradieAccessContext(c.db, c);
      return exportTimesheetsCsvQuery(c.db, c.tenantId, c.appId, input ?? {}, access.canReadCostRates);
    }),

    pushToPayroll: deps.tenantProcedure
      .input(
        z
          .object({
            provider: z.enum(["XERO", "MYOB", "QBO"]),
            dateFrom: z.string().datetime(),
            dateTo: z.string().datetime(),
          })
          .strict()
      )
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "timesheets:export_payroll");
        assertTradiePermission(c, "accounting:sync");
        if (!deps.onPushToPayroll) throw new Error("Payroll push is not configured.");
        const rows = await listTimesheetsQuery(c.db, c.tenantId, c.appId, {
          status: "APPROVED",
          dateFrom: input.dateFrom,
          dateTo: input.dateTo,
          limit: 500,
        });
        const unpushed = rows.filter((r) => !r.entry.payrollExportedAt);
        const byWorker = new Map<string, { workerUserId: string; workerName: string; minutes: number; entryIds: string[] }>();
        for (const r of unpushed) {
          const cur = byWorker.get(r.entry.userId) ?? {
            workerUserId: r.entry.userId,
            workerName: r.workerName || r.workerEmail || "Crew",
            minutes: 0,
            entryIds: [],
          };
          cur.minutes += r.entry.durationMinutes;
          cur.entryIds.push(r.entry.id);
          byWorker.set(r.entry.userId, cur);
        }
        const workers = Array.from(byWorker.values()).map((w) => ({
          workerUserId: w.workerUserId,
          workerName: w.workerName,
          hoursWorked: Number((w.minutes / 60).toFixed(2)),
          entryIds: w.entryIds,
        }));
        return deps.onPushToPayroll(c, {
          provider: input.provider,
          weekStart: input.dateFrom.slice(0, 10),
          weekEnd: input.dateTo.slice(0, 10),
          workers,
        });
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
