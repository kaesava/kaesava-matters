import {
  AssignVisitCrewInput,
  CreateVisitInput,
  GetDispatchBoardInput,
  RescheduleVisitInput,
} from "../dispatch/schemas.js";
import { getDispatchBoardQuery } from "../dispatch/queries.js";
import {
  assignVisitCrewCommand,
  createVisitCommand,
  rescheduleVisitCommand,
} from "../dispatch/commands.js";
import { assertTradiePermission, requireTradieCtx, type CreateTradieRouterDeps } from "./context.js";
import { getVisibleJobIdsQuery, resolveTradieAccessContext } from "../rbac/access-context.js";

export function createDispatchRouter<TProc>(deps: CreateTradieRouterDeps<TProc>) {
  return {
    getBoard: deps.tenantProcedure.input(GetDispatchBoardInput).query(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "jobs:read");
      const board = await getDispatchBoardQuery(c.db, c.tenantId, c.appId, input);
      const access = await resolveTradieAccessContext(c.db, c);
      const visibleJobIds = await getVisibleJobIdsQuery(c.db, access);
      if (visibleJobIds === null) return board;
      const allowed = new Set(visibleJobIds);
      return {
        ...board,
        visits: board.visits.filter((v: { jobId?: string }) => v.jobId && allowed.has(v.jobId)),
      };
    }),
    createVisit: deps.tenantProcedure.input(CreateVisitInput).mutation(async ({ ctx, input }) => {
      const c = requireTradieCtx(ctx);
      assertTradiePermission(c, "dispatch:write");
      return createVisitCommand(c.db, c, input);
    }),
    rescheduleVisit: deps.tenantProcedure
      .input(RescheduleVisitInput)
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "dispatch:write");
        return rescheduleVisitCommand(c.db, c, input);
      }),
    assignCrew: deps.tenantProcedure
      .input(AssignVisitCrewInput)
      .mutation(async ({ ctx, input }) => {
        const c = requireTradieCtx(ctx);
        assertTradiePermission(c, "dispatch:write");
        return assignVisitCrewCommand(c.db, c, input);
      }),
  };
}
