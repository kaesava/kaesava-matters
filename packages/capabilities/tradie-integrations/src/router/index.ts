import { z } from "zod";
import { resolveTypedAppFlags } from "@kaesava/config";
import type { DbOrTx } from "@kaesava/db/rings/tradie-matters";
import {
  AccountingProviderSchema,
  SaveAccountingConnectionInput,
  StartAccountingOAuthInput,
  UpsertEntityLinkInput,
  disconnectAccountingCommand,
  listAccountingConnectionsQuery,
  saveAccountingConnectionCommand,
  startAccountingOAuthCommand,
  syncAccountingNowCommand,
  upsertAccountingEntityLinkCommand,
  ExtractReceiptInput,
  extractReceiptViaAiVisionQuery,
  CreatePurchaseOrderInput,
  CreateSupplierBillInput,
  createPurchaseOrderCommand,
  sendPurchaseOrderCommand,
  convertPurchaseOrderToBillCommand,
  listPurchaseOrdersQuery,
  listSupplierBillsQuery,
  createSupplierBillCommand,
  getSmsCreditBalanceQuery,
  getPhoneConfigQuery,
  savePhoneConfigCommand,
  SavePhoneConfigInput,
  listSmsThreadsQuery,
  listSmsMessagesQuery,
  sendSmsReplyCommand,
  SendSmsReplyInput,
  SendOnMyWaySmsInput,
  sendOnMyWaySmsCommand,
  SendReviewBoosterInput,
  sendReviewBoosterCommand,
  getReviewRequestByTokenQuery,
  SubmitSatisfactionInput,
  submitCustomerSatisfactionCommand,
  type AccountingOAuthEnv,
  type AiGatewayEnv,
  type PurchaseOrderEmailEnv,
  type ReviewBoosterEnv,
  type TwilioRestEnv,
} from "../index.js";

export const TradieIntegrationsFlagsSchema = z
  .object({
    accountingSync: z.boolean().default(true),
    receiptOcr: z.boolean().default(true),
    smsComms: z.boolean().default(true),
    reviewBooster: z.boolean().default(true),
  })
  .passthrough();

export type TradieIntegrationsFlags = z.infer<typeof TradieIntegrationsFlagsSchema>;

export type TradieIntegrationsPermission =
  | "accounting:read"
  | "accounting:sync"
  | "accounting:manage"
  | "suppliers:read"
  | "suppliers:write"
  | "suppliers:submit_draft_receipt"
  | "suppliers:manage_po"
  | "sms:inbox"
  | "sms:on_my_way"
  | "sms:review_booster";

export interface IntegrationsProcedureContext {
  db: DbOrTx;
  tenantId?: string | null;
  appId?: string;
  userId?: string;
  role?: string | null;
  appRole?: string | null;
  session?: { role?: string | null; appRole?: string | null } | null;
  subscriptionStatus?: {
    isTrialExpired?: boolean;
    isGracePeriod?: boolean;
    isPastDue?: boolean;
    isDeactivated?: boolean;
  };
  appFeatureFlags?: Partial<Record<string, unknown>> | null;
  env?: AiGatewayEnv & TwilioRestEnv & AccountingOAuthEnv & PurchaseOrderEmailEnv & ReviewBoosterEnv;
}

export interface IntegrationsProcedureBuilder<TProc> {
  input<TSchema extends z.ZodTypeAny>(schema: TSchema): {
    query<TOut>(fn: (opts: { ctx: IntegrationsProcedureContext; input: z.infer<TSchema> }) => Promise<TOut>): TProc;
    mutation<TOut>(fn: (opts: { ctx: IntegrationsProcedureContext; input: z.infer<TSchema> }) => Promise<TOut>): TProc;
  };
  query<TOut>(fn: (opts: { ctx: IntegrationsProcedureContext }) => Promise<TOut>): TProc;
  mutation<TOut>(fn: (opts: { ctx: IntegrationsProcedureContext }) => Promise<TOut>): TProc;
}

function throwCoded(code: "FORBIDDEN" | "PRECONDITION_FAILED", message: string): never {
  throw Object.assign(new Error(message), { code });
}

function requireCtx(ctx: IntegrationsProcedureContext) {
  if (!ctx.tenantId || !ctx.appId || !ctx.userId) {
    throw new Error("Tenant context (tenantId, appId, userId) is required.");
  }
  return {
    db: ctx.db,
    tenantId: ctx.tenantId,
    appId: ctx.appId,
    userId: ctx.userId,
    env: ctx.env ?? {},
  };
}

function requireWrite(ctx: IntegrationsProcedureContext) {
  if (ctx.subscriptionStatus) {
    const isReadOnly =
      Boolean(ctx.subscriptionStatus.isTrialExpired) ||
      Boolean(ctx.subscriptionStatus.isGracePeriod) ||
      Boolean(ctx.subscriptionStatus.isPastDue) ||
      Boolean(ctx.subscriptionStatus.isDeactivated);
    if (isReadOnly) {
      throwCoded(
        "FORBIDDEN",
        "Your account is currently read-only. Please update your billing details to resume making changes."
      );
    }
  }
}

const DEFAULT_PERMISSION_ROLES: Record<TradieIntegrationsPermission, readonly string[]> = {
  "accounting:read": ["OWNER", "ADMIN", "BOOKKEEPER"],
  "accounting:sync": ["OWNER", "ADMIN", "BOOKKEEPER"],
  "accounting:manage": ["OWNER", "ADMIN"],
  "suppliers:read": ["OWNER", "ADMIN", "BOOKKEEPER"],
  "suppliers:write": ["OWNER", "ADMIN", "BOOKKEEPER"],
  "suppliers:submit_draft_receipt": ["OWNER", "ADMIN", "TRADIE"],
  "suppliers:manage_po": ["OWNER", "ADMIN"],
  "sms:inbox": ["OWNER", "ADMIN"],
  "sms:on_my_way": ["OWNER", "ADMIN", "TRADIE"],
  "sms:review_booster": ["OWNER", "ADMIN"],
};

async function checkPermission(
  ctx: IntegrationsProcedureContext,
  permission: TradieIntegrationsPermission,
  assertPermission?: (ctx: IntegrationsProcedureContext, perm: TradieIntegrationsPermission) => void | Promise<void>
) {
  if (assertPermission) {
    await assertPermission(ctx, permission);
    return;
  }
  const role = (ctx.appRole ?? ctx.session?.appRole ?? ctx.role ?? ctx.session?.role ?? "").toUpperCase();
  if (!role || !DEFAULT_PERMISSION_ROLES[permission].includes(role)) {
    throwCoded("FORBIDDEN", "You do not have permission to perform this action.");
  }
}

function requireFlag(ctx: IntegrationsProcedureContext, flag: keyof TradieIntegrationsFlags) {
  const flags = resolveTypedAppFlags(ctx.appId, ctx.appFeatureFlags ?? null, TradieIntegrationsFlagsSchema);
  if (!flags[flag]) {
    throwCoded("PRECONDITION_FAILED", `Feature '${flag}' is disabled for this workspace.`);
  }
}

export type AssertIntegrationsPermission = (
  ctx: IntegrationsProcedureContext,
  perm: TradieIntegrationsPermission
) => void | Promise<void>;

export function createAccountingRouter<TProc>(deps: {
  tenantProcedure: IntegrationsProcedureBuilder<TProc>;
  assertPermission?: AssertIntegrationsPermission;
}) {
  return {
    listConnections: deps.tenantProcedure.query(async ({ ctx }) => {
      requireFlag(ctx, "accountingSync");
      await checkPermission(ctx, "accounting:read", deps.assertPermission);
      const c = requireCtx(ctx);
      return listAccountingConnectionsQuery(c.db, c);
    }),
    startOAuth: deps.tenantProcedure.input(StartAccountingOAuthInput).mutation(async ({ ctx, input }) => {
      requireFlag(ctx, "accountingSync");
      requireWrite(ctx);
      await checkPermission(ctx, "accounting:manage", deps.assertPermission);
      const c = requireCtx(ctx);
      return startAccountingOAuthCommand(c.env, input);
    }),
    saveConnection: deps.tenantProcedure.input(SaveAccountingConnectionInput).mutation(async ({ ctx, input }) => {
      requireFlag(ctx, "accountingSync");
      requireWrite(ctx);
      await checkPermission(ctx, "accounting:manage", deps.assertPermission);
      const c = requireCtx(ctx);
      return saveAccountingConnectionCommand(c.db, c, input);
    }),
    disconnect: deps.tenantProcedure
      .input(z.object({ provider: AccountingProviderSchema }).strict())
      .mutation(async ({ ctx, input }) => {
        requireFlag(ctx, "accountingSync");
        requireWrite(ctx);
        await checkPermission(ctx, "accounting:manage", deps.assertPermission);
        const c = requireCtx(ctx);
        return disconnectAccountingCommand(c.db, c, input.provider);
      }),
    syncNow: deps.tenantProcedure
      .input(z.object({ provider: AccountingProviderSchema }).strict())
      .mutation(async ({ ctx, input }) => {
        requireFlag(ctx, "accountingSync");
        requireWrite(ctx);
        await checkPermission(ctx, "accounting:sync", deps.assertPermission);
        const c = requireCtx(ctx);
        return syncAccountingNowCommand(c.db, c, c.env, input.provider);
      }),
    upsertEntityLink: deps.tenantProcedure.input(UpsertEntityLinkInput).mutation(async ({ ctx, input }) => {
      requireFlag(ctx, "accountingSync");
      requireWrite(ctx);
      await checkPermission(ctx, "accounting:sync", deps.assertPermission);
      const c = requireCtx(ctx);
      return upsertAccountingEntityLinkCommand(c.db, c, input);
    }),
  };
}

export function createSuppliersRouter<TProc>(deps: {
  tenantProcedure: IntegrationsProcedureBuilder<TProc>;
  assertPermission?: AssertIntegrationsPermission;
}) {
  return {
    listBills: deps.tenantProcedure.query(async ({ ctx }) => {
      await checkPermission(ctx, "suppliers:read", deps.assertPermission);
      const c = requireCtx(ctx);
      return listSupplierBillsQuery(c.db, c);
    }),
    createBill: deps.tenantProcedure.input(CreateSupplierBillInput).mutation(async ({ ctx, input }) => {
      requireWrite(ctx);
      await checkPermission(ctx, "suppliers:write", deps.assertPermission);
      const c = requireCtx(ctx);
      return createSupplierBillCommand(c.db, c, input);
    }),
    submitDraftReceipt: deps.tenantProcedure.input(CreateSupplierBillInput).mutation(async ({ ctx, input }) => {
      requireWrite(ctx);
      await checkPermission(ctx, "suppliers:submit_draft_receipt", deps.assertPermission);
      const c = requireCtx(ctx);
      return createSupplierBillCommand(c.db, c, input);
    }),
    extractReceipt: deps.tenantProcedure.input(ExtractReceiptInput).mutation(async ({ ctx, input }) => {
      requireFlag(ctx, "receiptOcr");
      requireWrite(ctx);
      await checkPermission(ctx, "suppliers:submit_draft_receipt", deps.assertPermission);
      const c = requireCtx(ctx);
      return extractReceiptViaAiVisionQuery(c.env, input);
    }),
    listPurchaseOrders: deps.tenantProcedure.query(async ({ ctx }) => {
      await checkPermission(ctx, "suppliers:read", deps.assertPermission);
      const c = requireCtx(ctx);
      return listPurchaseOrdersQuery(c.db, c);
    }),
    createPurchaseOrder: deps.tenantProcedure.input(CreatePurchaseOrderInput).mutation(async ({ ctx, input }) => {
      requireWrite(ctx);
      await checkPermission(ctx, "suppliers:manage_po", deps.assertPermission);
      const c = requireCtx(ctx);
      return createPurchaseOrderCommand(c.db, c, input);
    }),
    sendPurchaseOrder: deps.tenantProcedure
      .input(z.object({ id: z.string().uuid() }).strict())
      .mutation(async ({ ctx, input }) => {
        requireWrite(ctx);
        await checkPermission(ctx, "suppliers:manage_po", deps.assertPermission);
        const c = requireCtx(ctx);
        return sendPurchaseOrderCommand(c.db, c, input.id, c.env);
      }),
    convertPurchaseOrderToBill: deps.tenantProcedure
      .input(z.object({ id: z.string().uuid() }).strict())
      .mutation(async ({ ctx, input }) => {
        requireWrite(ctx);
        await checkPermission(ctx, "suppliers:write", deps.assertPermission);
        const c = requireCtx(ctx);
        return convertPurchaseOrderToBillCommand(c.db, c, input.id);
      }),
  };
}

export function createSmsRouter<TProc>(deps: {
  tenantProcedure: IntegrationsProcedureBuilder<TProc>;
  publicProcedure: IntegrationsProcedureBuilder<TProc>;
  assertPermission?: AssertIntegrationsPermission;
}) {
  return {
    getCreditBalance: deps.tenantProcedure.query(async ({ ctx }) => {
      requireFlag(ctx, "smsComms");
      await checkPermission(ctx, "sms:inbox", deps.assertPermission);
      const c = requireCtx(ctx);
      return getSmsCreditBalanceQuery(c.db, c);
    }),
    getPhoneConfig: deps.tenantProcedure.query(async ({ ctx }) => {
      requireFlag(ctx, "smsComms");
      await checkPermission(ctx, "sms:inbox", deps.assertPermission);
      const c = requireCtx(ctx);
      return getPhoneConfigQuery(c.db, c);
    }),
    savePhoneConfig: deps.tenantProcedure.input(SavePhoneConfigInput).mutation(async ({ ctx, input }) => {
      requireFlag(ctx, "smsComms");
      requireWrite(ctx);
      await checkPermission(ctx, "sms:inbox", deps.assertPermission);
      const c = requireCtx(ctx);
      return savePhoneConfigCommand(c.db, c, input);
    }),
    listThreads: deps.tenantProcedure.query(async ({ ctx }) => {
      requireFlag(ctx, "smsComms");
      await checkPermission(ctx, "sms:inbox", deps.assertPermission);
      const c = requireCtx(ctx);
      return listSmsThreadsQuery(c.db, c);
    }),
    listMessages: deps.tenantProcedure
      .input(z.object({ recipient: z.string().min(1) }).strict())
      .query(async ({ ctx, input }) => {
        requireFlag(ctx, "smsComms");
        await checkPermission(ctx, "sms:inbox", deps.assertPermission);
        const c = requireCtx(ctx);
        return listSmsMessagesQuery(c.db, c, input.recipient);
      }),
    sendReply: deps.tenantProcedure.input(SendSmsReplyInput).mutation(async ({ ctx, input }) => {
      requireFlag(ctx, "smsComms");
      requireWrite(ctx);
      await checkPermission(ctx, "sms:inbox", deps.assertPermission);
      const c = requireCtx(ctx);
      return sendSmsReplyCommand(c.db, c, c.env, input);
    }),
    sendOnMyWay: deps.tenantProcedure.input(SendOnMyWaySmsInput).mutation(async ({ ctx, input }) => {
      requireFlag(ctx, "smsComms");
      requireWrite(ctx);
      await checkPermission(ctx, "sms:on_my_way", deps.assertPermission);
      const c = requireCtx(ctx);
      return sendOnMyWaySmsCommand(c.db, c, c.env, input);
    }),
    sendReviewBooster: deps.tenantProcedure.input(SendReviewBoosterInput).mutation(async ({ ctx, input }) => {
      requireFlag(ctx, "reviewBooster");
      requireWrite(ctx);
      await checkPermission(ctx, "sms:review_booster", deps.assertPermission);
      const c = requireCtx(ctx);
      const flags = resolveTypedAppFlags(ctx.appId, ctx.appFeatureFlags ?? null, TradieIntegrationsFlagsSchema);
      return sendReviewBoosterCommand(c.db, c, input, { ...c.env, smsCommsEnabled: flags.smsComms });
    }),
    getByToken: deps.publicProcedure
      .input(z.object({ reviewRequestId: z.string().uuid() }).strict())
      .query(async ({ ctx, input }) => {
        return getReviewRequestByTokenQuery(ctx.db, input.reviewRequestId);
      }),
    submitSatisfaction: deps.publicProcedure.input(SubmitSatisfactionInput).mutation(async ({ ctx, input }) => {
      return submitCustomerSatisfactionCommand(ctx.db, input);
    }),
  };
}
