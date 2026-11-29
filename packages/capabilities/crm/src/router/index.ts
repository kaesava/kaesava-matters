import type { z } from "zod";
import type { DbOrTx } from "@kaesava/db/rings/capabilities";
import {
  archiveContactCommand,
  archiveSiteCommand,
  createContactCommand,
  createSiteCommand,
  linkContactSiteCommand,
  updateContactCommand,
  updateSiteCommand,
} from "../commands.js";
import {
  getContactDetailQuery,
  getContactQuery,
  getSiteDetailQuery,
  getSiteQuery,
  listContactsQuery,
  listSitesQuery,
} from "../queries.js";
import {
  CreateContactInput,
  CreateSiteInput,
  CrmIdInput,
  CrmSearchListInput,
  LinkContactSiteInput,
  UpdateContactInput,
  UpdateSiteInput,
} from "../schemas.js";

export interface CrmRouterContext {
  db: DbOrTx;
  tenantId: string;
  appId: string;
  userId: string;
  session?: { role?: string | null; appRole?: string | null } | null;
}

export interface CrmProcedureBuilder<TProc> {
  input<TSchema extends z.ZodTypeAny>(schema: TSchema): {
    query<TOut>(fn: (opts: { ctx: CrmRouterContext; input: z.infer<TSchema> }) => Promise<TOut>): TProc;
    mutation<TOut>(fn: (opts: { ctx: CrmRouterContext; input: z.infer<TSchema> }) => Promise<TOut>): TProc;
  };
  query<TOut>(fn: (opts: { ctx: CrmRouterContext }) => Promise<TOut>): TProc;
  mutation<TOut>(fn: (opts: { ctx: CrmRouterContext }) => Promise<TOut>): TProc;
}

export interface CrmRouterDeps<TProc> {
  tenantProcedure: CrmProcedureBuilder<TProc>;
  onWriteGuard?: (ctx: CrmRouterContext) => void;
  onAdminGuard?: (ctx: CrmRouterContext) => void;
}

export function createContactsRouter<TProc>(deps: CrmRouterDeps<TProc>) {
  return {
    list: deps.tenantProcedure.input(CrmSearchListInput).query(async ({ ctx, input }) => {
      return listContactsQuery(ctx.db, ctx.tenantId, ctx.appId, input.search, input.limit);
    }),
    get: deps.tenantProcedure.input(CrmIdInput).query(async ({ ctx, input }) => {
      return getContactQuery(ctx.db, ctx.tenantId, ctx.appId, input.id);
    }),
    getDetail: deps.tenantProcedure.input(CrmIdInput).query(async ({ ctx, input }) => {
      return getContactDetailQuery(ctx.db, ctx.tenantId, ctx.appId, input.id);
    }),
    create: deps.tenantProcedure.input(CreateContactInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return createContactCommand(ctx.db, ctx, input);
    }),
    update: deps.tenantProcedure.input(UpdateContactInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return updateContactCommand(ctx.db, ctx, input);
    }),
    archive: deps.tenantProcedure.input(CrmIdInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      deps.onAdminGuard?.(ctx);
      return archiveContactCommand(ctx.db, ctx, input.id);
    }),
    linkSite: deps.tenantProcedure.input(LinkContactSiteInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return linkContactSiteCommand(ctx.db, ctx, input);
    }),
  };
}

export function createSitesRouter<TProc>(deps: CrmRouterDeps<TProc>) {
  return {
    list: deps.tenantProcedure.input(CrmSearchListInput).query(async ({ ctx, input }) => {
      return listSitesQuery(ctx.db, ctx.tenantId, ctx.appId, input.search, input.limit);
    }),
    get: deps.tenantProcedure.input(CrmIdInput).query(async ({ ctx, input }) => {
      return getSiteQuery(ctx.db, ctx.tenantId, ctx.appId, input.id);
    }),
    getDetail: deps.tenantProcedure.input(CrmIdInput).query(async ({ ctx, input }) => {
      return getSiteDetailQuery(ctx.db, ctx.tenantId, ctx.appId, input.id);
    }),
    create: deps.tenantProcedure.input(CreateSiteInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return createSiteCommand(ctx.db, ctx, input);
    }),
    update: deps.tenantProcedure.input(UpdateSiteInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      return updateSiteCommand(ctx.db, ctx, input);
    }),
    archive: deps.tenantProcedure.input(CrmIdInput).mutation(async ({ ctx, input }) => {
      deps.onWriteGuard?.(ctx);
      deps.onAdminGuard?.(ctx);
      return archiveSiteCommand(ctx.db, ctx, input.id);
    }),
  };
}
