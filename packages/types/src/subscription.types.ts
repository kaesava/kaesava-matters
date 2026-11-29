import { z } from "zod";

export const SubscriptionStatusSchema = z.enum([
  "TRIAL_ACTIVE",
  "TRIAL_EXPIRED",
  "SUBSCRIBED",
  "PAST_DUE",
  "PAUSED",
  "DEACTIVATED",
]);

export const SubscriptionTierSchema = z.enum(["standard", "household", "team"]);

export const BillingCycleSchema = z.enum(["monthly", "annual", "founding"]);

export const PlanKeySchema = z.string().min(1).max(64);
export type PlanKey = z.infer<typeof PlanKeySchema>;

export function buildExportFileName(dateStr: string, appSlug = "workspace"): string {
  return `${appSlug}-backup-${dateStr}.zip`;
}
