import type { z } from "zod";
import type { DbOrTx } from "@kaesava/db/rings/capabilities";
import { createTimeEntryCommand, listTimeEntriesQuery, transitionTimeEntryCommand } from "../commands.js";
import { CreateTimeEntryInput, ListTimeEntriesInput, TransitionTimeEntryInput } from "../schemas.js";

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
  onWriteGuard?: (ctx: TimesheetsRouterContext) => void;
  onStatusTransition?: (ctx: TimesheetsRouterContext, ev: { id: string; from: string; to: string }) => Promise<void>;
}

export function createTimesheetsRouter<TProc>(deps: TimesheetsRouterDeps<TProc>) {
  return {
    list: deps.tenantProcedure.input(ListTimeEntriesInput).query(async ({ ctx, input }) => {
      return listTimeEntriesQuery(ctx.db, ctx.tenantId, ctx.appId, input);
    }),
    create: deps.tenantProcedure.input(CreateTimeEntryInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return createTimeEntryCommand(ctx.db, ctx, input);
    }),
    transition: deps.tenantProcedure.input(TransitionTimeEntryInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      const res = await transitionTimeEntryCommand(ctx.db, ctx, input.id, input.status, deps.transitionGraph);
      await deps.onStatusTransition?.(ctx, { id: input.id, from: res.previousStatus, to: input.status });
      return res.entry;
    }),
  };
}
