import type { z } from "zod";
import type { DbOrTx } from "@kaesava/db/rings/capabilities";
import {
  archiveTimeEntryCommand,
  bulkApproveTimeEntriesCommand,
  createTimeEntryCommand,
  listTimeEntriesQuery,
  setTimeEntryBillableCommand,
  startTimerCommand,
  stopTimerCommand,
  transitionTimeEntryCommand,
  updateTimeEntryCommand,
} from "../commands.js";
import {
  ArchiveTimeEntryInput,
  BulkApproveTimeEntriesInput,
  CreateTimeEntryInput,
  ListTimeEntriesInput,
  SetBillableInput,
  StartTimerInput,
  StopTimerInput,
  TransitionTimeEntryInput,
  UpdateTimeEntryInput,
} from "../schemas.js";

export interface TimesheetsRouterContext {
  db: DbOrTx;
  tenantId: string;
  appId: string;
  userId: string;
}

export interface TimesheetsProcedureBuilder<TProc> {
  input<TSchema extends z.ZodTypeAny>(schema: TSchema): {
    query<TOut>(fn: (opts: { ctx: TimesheetsRouterContext; input: z.infer<TSchema> }) => Promise<TOut>): TProc;
    mutation<TOut>(fn: (opts: { ctx: TimesheetsRouterContext; input: z.infer<TSchema> }) => Promise<TOut>): TProc;
  };
}

export interface TimesheetsRouterDeps<TProc> {
  tenantProcedure: TimesheetsProcedureBuilder<TProc>;
  transitionGraph?: Record<string, readonly string[]>;
  onReadGuard?: (ctx: TimesheetsRouterContext) => void;
  onWriteGuard?: (ctx: TimesheetsRouterContext) => void;
  onApproveGuard?: (ctx: TimesheetsRouterContext) => void;
  onStatusTransition?: (ctx: TimesheetsRouterContext, ev: { id: string; from: string; to: string }) => Promise<void>;
}

export function createTimesheetsRouter<TProc>(deps: TimesheetsRouterDeps<TProc>) {
  return {
    list: deps.tenantProcedure.input(ListTimeEntriesInput).query(async ({ ctx, input }) => {
      deps.onReadGuard?.(ctx);
      return listTimeEntriesQuery(ctx.db, ctx.tenantId, ctx.appId, input);
    }),
    create: deps.tenantProcedure.input(CreateTimeEntryInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return createTimeEntryCommand(ctx.db, ctx, input);
    }),
    update: deps.tenantProcedure.input(UpdateTimeEntryInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return updateTimeEntryCommand(ctx.db, ctx, input);
    }),
    archive: deps.tenantProcedure.input(ArchiveTimeEntryInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return archiveTimeEntryCommand(ctx.db, ctx, input.id);
    }),
    startTimer: deps.tenantProcedure.input(StartTimerInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return startTimerCommand(ctx.db, ctx, input);
    }),
    stopTimer: deps.tenantProcedure.input(StopTimerInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return stopTimerCommand(ctx.db, ctx, input);
    }),
    transition: deps.tenantProcedure.input(TransitionTimeEntryInput).mutation(async ({ ctx, input }) => {
      deps.onApproveGuard?.(ctx);
      const res = await transitionTimeEntryCommand(
        ctx.db,
        ctx,
        input.id,
        input.status,
        deps.transitionGraph,
        input.rejectionReason
      );
      await deps.onStatusTransition?.(ctx, { id: input.id, from: res.previousStatus, to: input.status });
      return res.entry;
    }),
    bulkApprove: deps.tenantProcedure.input(BulkApproveTimeEntriesInput).mutation(async ({ ctx, input }) => {
      deps.onApproveGuard?.(ctx);
      return bulkApproveTimeEntriesCommand(ctx.db, ctx, input.ids);
    }),
    setBillable: deps.tenantProcedure.input(SetBillableInput).mutation(async ({ ctx, input }) => {
      deps.onApproveGuard?.(ctx);
      return setTimeEntryBillableCommand(ctx.db, ctx, input.id, input.isBillable);
    }),
  };
}
