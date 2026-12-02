import { defineAppRolePolicy } from "@kaesava/core";

export type TradieAppRole = "OWNER" | "ADMIN" | "TRADIE" | "BOOKKEEPER";

export type TradiePermission =
  | "business:read"
  | "business:write"
  | "business:write_payouts"
  | "team:read"
  | "team:write"
  | "team:read_cost_rates"
  | "jobs:read"
  | "jobs:write"
  | "jobs:archive"
  | "dispatch:write"
  | "pricebook:write"
  | "crm:archive"
  | "variations:approve"
  | "quotes:write"
  | "invoices:read"
  | "invoices:write"
  | "invoices:record_payment"
  | "timesheets:read_own"
  | "timesheets:read_all"
  | "timesheets:write_own"
  | "timesheets:write_all"
  | "timesheets:write"
  | "timesheets:approve"
  | "timesheets:export_payroll"
  | "accounting:read"
  | "accounting:sync"
  | "accounting:manage"
  | "suppliers:read"
  | "suppliers:write"
  | "suppliers:submit_draft_receipt"
  | "suppliers:manage_po"
  | "sms:inbox"
  | "sms:on_my_way"
  | "files:archive"
  | "reports:read";

export const tradieRolePolicy = defineAppRolePolicy<TradieAppRole, TradiePermission>({
  OWNER: {
    baseRole: "OWNER",
    rank: 100,
    permissions: ["*"],
  },
  ADMIN: {
    baseRole: "MEMBER",
    rank: 50,
    permissions: [
      "business:read",
      "business:write",
      "team:read",
      "team:write",
      "team:read_cost_rates",
      "jobs:read",
      "jobs:write",
      "jobs:archive",
      "dispatch:write",
      "pricebook:write",
      "crm:archive",
      "variations:approve",
      "quotes:write",
      "invoices:read",
      "invoices:write",
      "invoices:record_payment",
      "timesheets:read_own",
      "timesheets:read_all",
      "timesheets:write_own",
      "timesheets:write_all",
      "timesheets:read_own",
      "timesheets:write_own",
      "timesheets:write",
      "timesheets:approve",
      "timesheets:export_payroll",
      "accounting:read",
      "accounting:sync",
      "accounting:manage",
      "suppliers:read",
      "suppliers:write",
      "suppliers:submit_draft_receipt",
      "suppliers:manage_po",
      "sms:inbox",
      "sms:on_my_way",
      "files:archive",
      "reports:read",
    ],
  },
  TRADIE: {
    baseRole: "MEMBER",
    rank: 10,
    permissions: [
      "business:read",
      "team:read",
      "jobs:read",
      "jobs:write",
      "quotes:write",
      "timesheets:read_own",
      "timesheets:write_own",
      "timesheets:write",
      "suppliers:submit_draft_receipt",
      "sms:on_my_way",
    ],
  },
  BOOKKEEPER: {
    baseRole: "VIEWER",
    rank: 10,
    permissions: [
      "business:read",
      "team:read",
      "team:read_cost_rates",
      "jobs:read",
      "invoices:read",
      "invoices:record_payment",
      "timesheets:read_own",
      "timesheets:read_all",
      "timesheets:export_payroll",
      "accounting:read",
      "accounting:sync",
      "suppliers:read",
      "suppliers:write",
      "reports:read",
    ],
  },
});

export function validateTradieRolePair(
  baseRole: string | null | undefined,
  appRole: string | null | undefined
): TradieAppRole {
  const effective = tradieRolePolicy.resolveEffectiveRole(baseRole, appRole);
  if (!effective) {
    throw new Error(`Invalid Tradie Matters role (${appRole ?? "null"}).`);
  }
  const expectedBase = tradieRolePolicy.getBaseRole(effective);
  if ((baseRole ?? "").toUpperCase() !== expectedBase) {
    throw new Error(`Role ${effective} must use base role ${expectedBase}.`);
  }
  return effective;
}

export function canReadInternalCostRates(
  baseRole: string | null | undefined,
  appRole: string | null | undefined
): boolean {
  return tradieRolePolicy.can(baseRole, appRole, "team:read_cost_rates");
}

export function canManageBusiness(
  baseRole: string | null | undefined,
  appRole: string | null | undefined
): boolean {
  return tradieRolePolicy.can(baseRole, appRole, "business:write");
}

export function canManageTeam(
  baseRole: string | null | undefined,
  appRole: string | null | undefined
): boolean {
  return tradieRolePolicy.can(baseRole, appRole, "team:write");
}
