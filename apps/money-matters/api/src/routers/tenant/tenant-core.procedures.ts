import { tenantProcedure, authenticatedProcedure, privateOwnerProcedure, publicProcedure, privateTenantProcedure, requiresWriteAccess } from '../../trpc/trpc.js';
import { MONEY_MATTERS_APP_ID, clearEdgeContextCache } from '../../trpc/edge-context.js';
import { db, tenants, tenantUsers, earlyAccessSubscribers, apps } from "@kaesava/db";
import { and, eq, sql, asc, isNull } from "drizzle-orm";
import { inngest } from '../../inngest/client.js';
import { createTenantHandler, cancelSetupHandler, getTenantHandler, exportDataHandler, deleteMyAccountHandler } from "@kaesava/capability-tenant";
import { checkEmailAuthProviderHandler, getAuthMethodsHandler, setAccountPasswordHandler } from "@kaesava/capability-auth";
import {
  createMoneyMattersTenantLifecycleHooks,
  createMoneyMattersExportContributor,
} from "@money-matters/capability-budgeting";
import {
  CreateTenantCommand,
  CheckEmailAuthProviderInputSchema,
  SetAccountPasswordInputSchema,
  DEFAULT_APP_FEATURE_FLAGS,
} from "@kaesava/types";
import { resolveEffectiveAppFlags } from "@kaesava/config";
import { hashPassword } from "better-auth/crypto";
import { checkRateLimit, deleteFileFromBucket, getPresignedDownloadUrl } from "@kaesava/core";
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { captureIfConsented, identifyIfConsented } from '../../lib/posthog.js';

export const tenantCoreProcedures = {
  createTenant: authenticatedProcedure
    .input(CreateTenantCommand)
    .mutation(async ({ input, ctx }) => {
      const appId = ctx.appId || ctx.session?.appId || MONEY_MATTERS_APP_ID;
      const handler = createTenantHandler(ctx.db || db, createMoneyMattersTenantLifecycleHooks());
      const result = await handler(input, appId, ctx.userId, ctx.email, ctx.session?.displayName);
      clearEdgeContextCache();

      if (ctx.email) {
        const derivedName = input.name.replace(/'s Household$/i, "").trim();
        inngest.send({
          name: 'auth/user.signup',
          data: {
            userId: ctx.userId!,
            tenantId: result.tenantId,
            appId,
            email: ctx.email,
            displayName: ctx.session?.displayName || (derivedName && derivedName !== "My Household" ? derivedName : undefined),
          },
        }).catch(() => {});
      }

      await identifyIfConsented(ctx.db, ctx.userId, {
        app_id: appId,
        has_tenant: true,
      });
      await captureIfConsented(ctx.db, ctx.userId, 'tenant_created', {
        app_id: appId,
        has_tenant: true,
      });
      return result;
    }),

  getTenantStatus: authenticatedProcedure
    .query(async ({ ctx }) => {
      let setupCompleted = false;
      let setupStatus: "PENDING" | "CANCELLED" | "COMPLETED" = "PENDING";
      const appId = ctx.appId || MONEY_MATTERS_APP_ID;

      if (ctx.tenantId) {
        const [tenant] = await ctx.db
          .select({
            setupStatus: tenants.setupStatus,
            setupCompletedAt: tenants.setupCompletedAt,
          })
          .from(tenants)
          .where(eq(tenants.id, ctx.tenantId))
          .limit(1);

        setupStatus = (tenant?.setupStatus as "PENDING" | "CANCELLED" | "COMPLETED") || "PENDING";
        setupCompleted =
          setupStatus === "COMPLETED" ||
          setupStatus === "CANCELLED" ||
          Boolean(tenant?.setupCompletedAt);
      }

      const [appRecord] = await ctx.db
        .select({
          featureFlags: apps.featureFlags,
        })
        .from(apps)
        .where(eq(apps.id, appId))
        .limit(1);

      return {
        hasTenant: ctx.tenantId !== null,
        tenantId: ctx.tenantId,
        setupCompleted,
        setupStatus,
        features: {
          ...DEFAULT_APP_FEATURE_FLAGS,
          ...resolveEffectiveAppFlags(appId, appRecord?.featureFlags),
        },
      };
    }),

  cancelSetup: privateTenantProcedure
    .mutation(async ({ ctx }) => {
      requiresWriteAccess(ctx);
      const appId = ctx.appId || MONEY_MATTERS_APP_ID;
      const handler = cancelSetupHandler(ctx.db, createMoneyMattersTenantLifecycleHooks());
      return await handler(ctx.tenantId!, appId, ctx.userId!);
    }),

  getTenant: tenantProcedure
    .query(async ({ ctx }) => {
      const handler = getTenantHandler(ctx.db, createMoneyMattersTenantLifecycleHooks());
      return await handler(ctx.tenantId!, ctx.appId!);
    }),

  exportMyData: privateTenantProcedure
    .query(async ({ ctx }) => {
      const handler = exportDataHandler(
        ctx.db,
        getPresignedDownloadUrl,
        undefined,
        [createMoneyMattersExportContributor(getPresignedDownloadUrl)]
      );
      return await handler(ctx.tenantId!, ctx.userId!, ctx.appId!);
    }),

  deleteMyAccount: privateOwnerProcedure
    .mutation(async ({ ctx }) => {
      const handler = deleteMyAccountHandler(
        ctx.db,
        deleteFileFromBucket,
        createMoneyMattersTenantLifecycleHooks()
      );
      const result = await handler(ctx.tenantId!, ctx.userId!, ctx.email!, ctx.appId!);
      clearEdgeContextCache();

      inngest.send({
        name: 'user/account.delete-requested',
        data: {
          userId: ctx.userId!,
          tenantId: ctx.tenantId ?? undefined,
          email: ctx.email ?? undefined,
        },
      }).catch(() => {});

      return result;
    }),

  listUserTenants: authenticatedProcedure
    .query(async ({ ctx }) => {
      const records = await ctx.db
        .select({
          id: tenants.id,
          name: tenants.name,
          role: tenantUsers.role,
        })
        .from(tenantUsers)
        .innerJoin(tenants, eq(tenantUsers.tenantId, tenants.id))
        .where(
          and(
            eq(tenantUsers.userId, ctx.userId!),
            eq(tenants.appId, ctx.appId || MONEY_MATTERS_APP_ID),
            eq(tenantUsers.inviteStatus, "ACCEPTED"),
            isNull(tenantUsers.archivedAt)
          )
        )
        .orderBy(
          sql`CASE WHEN ${tenantUsers.role} = 'OWNER' THEN 0 ELSE 1 END`,
          asc(tenantUsers.createdAt)
        );

      return records.map((r) => ({
        ...r,
        isCurrent: r.id === ctx.tenantId,
      }));
    }),

  switchTenant: authenticatedProcedure
    .input(z.object({ tenantId: z.string().uuid() }).strict())
    .mutation(async ({ input, ctx }) => {
      const appId = ctx.appId || MONEY_MATTERS_APP_ID;
      const [membership] = await ctx.db
        .select({ tenantId: tenantUsers.tenantId })
        .from(tenantUsers)
        .innerJoin(tenants, eq(tenantUsers.tenantId, tenants.id))
        .where(
          and(
            eq(tenantUsers.tenantId, input.tenantId),
            eq(tenantUsers.userId, ctx.userId!),
            eq(tenants.appId, appId),
            eq(tenantUsers.inviteStatus, "ACCEPTED"),
            isNull(tenantUsers.archivedAt),
            isNull(tenants.archivedAt)
          )
        )
        .limit(1);

      if (!membership) {
        throw new Error("You do not have access to switch to this household.");
      }

      return { success: true, activeTenantId: input.tenantId };
    }),

  subscribeEarlyAccess: publicProcedure
    .input(z.object({ email: z.string().email() }).strict())
    .mutation(async ({ input, ctx }) => {
      const appId = ctx.appId ?? MONEY_MATTERS_APP_ID;
      const normalizedEmail = input.email.trim().toLowerCase();
      const now = new Date();

      await ctx.db
        .insert(earlyAccessSubscribers)
        .values({
          appId,
          email: normalizedEmail,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [earlyAccessSubscribers.appId, earlyAccessSubscribers.email],
          set: {
            updatedAt: now,
          },
        });

      return { success: true };
    }),

  checkEmailAuthProvider: publicProcedure
    .input(CheckEmailAuthProviderInputSchema)
    .query(async ({ input, ctx }) => {
      const clientIp =
        ctx.req?.headers.get('cf-connecting-ip') ||
        ctx.req?.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        'unknown-ip';
      const { allowed } = await checkRateLimit(`auth:provider:${clientIp}`, 15, 60);
      if (!allowed) {
        throw new TRPCError({
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many requests. Please try again shortly.',
        });
      }
      const handler = checkEmailAuthProviderHandler(ctx.db || db);
      return await handler(input.email);
    }),

  getAuthMethods: authenticatedProcedure.query(async ({ ctx }) => {
    const handler = getAuthMethodsHandler(ctx.db || db);
    return await handler(ctx.userId);
  }),

  setAccountPassword: authenticatedProcedure
    .input(SetAccountPasswordInputSchema)
    .mutation(async ({ input, ctx }) => {
      const handler = setAccountPasswordHandler(ctx.db || db, hashPassword);
      try {
        return await handler(ctx.userId, input.newPassword);
      } catch (err) {
        if (err instanceof Error && err.message === "PASSWORD_ALREADY_SET") {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Password is already set for this account.",
          });
        }
        throw err;
      }
    }),

};
