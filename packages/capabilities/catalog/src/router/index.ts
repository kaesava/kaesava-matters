import type { z } from "zod";
import type { DbOrTx } from "@kaesava/db/rings/capabilities";
import {
  archiveCatalogItemCommand,
  createCatalogItemCommand,
  listCatalogItemsQuery,
  updateCatalogItemCommand,
} from "../commands.js";
import {
  CatalogIdInput,
  CatalogSearchInput,
  CreateCatalogItemInput,
  UpdateCatalogItemInput,
} from "../schemas.js";

export interface CatalogRouterContext {
  db: DbOrTx;
  tenantId: string;
  appId: string;
  userId: string;
}

export interface CatalogProcedureBuilder<TProc> {
  input<TSchema extends z.ZodTypeAny>(schema: TSchema): {
    query<TOut>(fn: (opts: { ctx: CatalogRouterContext; input: z.infer<TSchema> }) => Promise<TOut>): TProc;
    mutation<TOut>(fn: (opts: { ctx: CatalogRouterContext; input: z.infer<TSchema> }) => Promise<TOut>): TProc;
  };
}

export interface CatalogRouterDeps<TProc> {
  tenantProcedure: CatalogProcedureBuilder<TProc>;
  onWriteGuard?: (ctx: CatalogRouterContext) => void;
}

export function createCatalogRouter<TProc>(deps: CatalogRouterDeps<TProc>) {
  return {
    list: deps.tenantProcedure.input(CatalogSearchInput).query(async ({ ctx, input }) => {
      return listCatalogItemsQuery(ctx.db, ctx.tenantId, ctx.appId, input.query, input.category, input.limit);
    }),
    fuzzySearch: deps.tenantProcedure.input(CatalogSearchInput).query(async ({ ctx, input }) => {
      return listCatalogItemsQuery(ctx.db, ctx.tenantId, ctx.appId, input.query, input.category, input.limit);
    }),
    create: deps.tenantProcedure.input(CreateCatalogItemInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return createCatalogItemCommand(ctx.db, ctx, input);
    }),
    update: deps.tenantProcedure.input(UpdateCatalogItemInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return updateCatalogItemCommand(ctx.db, ctx, input);
    }),
    archive: deps.tenantProcedure.input(CatalogIdInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return archiveCatalogItemCommand(ctx.db, ctx, input.id);
    }),
  };
}
