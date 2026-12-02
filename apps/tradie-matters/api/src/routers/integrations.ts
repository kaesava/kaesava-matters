import { TRPCError, type AnyProcedure } from "@trpc/server";
import {
  createAccountingRouter,
  createReceiptsRouter,
  createSmsRouter,
  type IntegrationsProcedureBuilder,
  type IntegrationsProcedureContext,
  type TradieIntegrationsPermission,
} from "@tradie-matters/capability-integrations/router";
import { tradieRolePolicy } from "@tradie-matters/capability-operations";
import { publicProcedure, writableTenantProcedure } from "../trpc/trpc.js";

const tenantProc = writableTenantProcedure as unknown as IntegrationsProcedureBuilder<AnyProcedure>;
const pubProc = publicProcedure as unknown as IntegrationsProcedureBuilder<AnyProcedure>;

function assertIntegrationsPermission(
  ctx: IntegrationsProcedureContext,
  perm: TradieIntegrationsPermission
) {
  const baseRole = ctx.role ?? ctx.session?.role;
  const appRole = ctx.appRole ?? ctx.session?.appRole;
  const mappedPerm =
    perm === "sms:review_booster"
      ? "sms:inbox"
      : perm === "receipts:extract"
        ? "jobs:write"
        : perm;
  if (!tradieRolePolicy.can(baseRole, appRole, mappedPerm)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "You do not have permission to perform this action." });
  }
}

export const accountingRouter = createAccountingRouter<AnyProcedure>({
  tenantProcedure: tenantProc,
  assertPermission: assertIntegrationsPermission,
});

export const receiptsRouter = createReceiptsRouter<AnyProcedure>({
  tenantProcedure: tenantProc,
  assertPermission: assertIntegrationsPermission,
});

export const smsRouter = createSmsRouter<AnyProcedure>({
  tenantProcedure: tenantProc,
  publicProcedure: pubProc,
  assertPermission: assertIntegrationsPermission,
});
