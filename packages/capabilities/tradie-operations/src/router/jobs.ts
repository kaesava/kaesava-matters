import { z } from "zod";
import { tmJobs } from "@kaesava/db/rings/tradie-matters";
import {
  bookRepeatJobCommand,
  listDueRepeatRemindersQuery,
  snoozeOrDismissRepeatReminderCommand,
} from "../jobs/repeats.js";
import { unarchiveEntityCommand } from "../archive-utils.js";
import { IdInput } from "../crm/schemas.js";
import {
  CreateJobInput,
  ListJobsInput,
  TransitionJobStatusInput,
  UpdateJobInput,
} from "../jobs/schemas.js";
import { getJobDetailQuery, listJobsQuery } from "../jobs/queries.js";
import {
  archiveJobCommand,
  createJobCommand,
  transitionJobStatusCommand,
  updateJobCommand,
} from "../jobs/commands.js";
import { assertTradiePermission, requireTradieCtx, type CreateTradieRouterDeps } from "./context.js";
import { assertJobVisible, getVisibleJobIdsQuery, resolveTradieAccessContext } from "../rbac/access-context.js";

export function createJobsRouter<TProc>(deps: CreateTradieRouterDeps<TProc>) {
  return {
    list: deps.tenantProcedure.input(ListJobsInput).query(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:read");
      const access = await resolveTradieAccessContext(c.db, c);
      const visibleJobIds = await getVisibleJobIdsQuery(c.db, access);
      return listJobsQuery(c.db, c.tenantId, c.appId, input, visibleJobIds);
    }),
    getDetail: deps.tenantProcedure.input(IdInput).query(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:read");
      const access = await resolveTradieAccessContext(c.db, c);
      await assertJobVisible(c.db, access, input.id);
      return getJobDetailQuery(c.db, c.tenantId, c.appId, input.id, {
        canReadCostRates: access.canReadCostRates,
        onlyUserId: access.isTradie ? c.userId : undefined,
      });
    }),
    create: deps.tenantProcedure.input(CreateJobInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:write");
      return createJobCommand(c.db, c, input);
    }),
    update: deps.tenantProcedure.input(UpdateJobInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:write");
      return updateJobCommand(c.db, c, input);
    }),
    transitionStatus: deps.tenantProcedure
      .input(TransitionJobStatusInput)
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "jobs:write");
        return transitionJobStatusCommand(c.db, c, input.id, input.status);
      }),
    archive: deps.tenantProcedure.input(IdInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:archive");
      return archiveJobCommand(c.db, c, input.id);
    }),
    unarchive: deps.tenantProcedure.input(IdInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:archive");
      return unarchiveEntityCommand(c.db, tmJobs, tmJobs, c, input.id);
    }),
    listDueRepeatReminders: deps.tenantProcedure
      .input(z.object({ horizonDays: z.number().int().min(1).max(90).optional() }).strict().optional())
      .query(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "jobs:read");
        return listDueRepeatRemindersQuery(c.db, c.tenantId, c.appId, input?.horizonDays ?? 14);
      }),
    bookRepeatJob: deps.tenantProcedure
      .input(z.object({ sourceJobId: z.string().uuid(), scheduledStart: z.string().datetime().nullable().optional() }).strict())
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "jobs:write");
        return bookRepeatJobCommand(c.db, c, input.sourceJobId, input.scheduledStart);
      }),
    snoozeOrDismissRepeatReminder: deps.tenantProcedure
      .input(z.object({ jobId: z.string().uuid(), action: z.enum(["SNOOZE_7D", "DISMISS"]) }).strict())
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "jobs:write");
        return snoozeOrDismissRepeatReminderCommand(c.db, c, input.jobId, input.action);
      }),
  };
}
