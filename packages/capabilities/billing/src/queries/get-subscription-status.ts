/**
 * Resolves the current billing/subscription state for a tenant.
 * Calculates days remaining in trial and derives typed boolean flags.
 */
import { eq } from "drizzle-orm";
import { tenants, type DbOrTx } from "@kaesava/db/rings/capabilities";
import { PlanKeySchema, SubscriptionStatusDto } from "@kaesava/types";
import type { SubscriptionStatusDto as TSubscriptionStatusDto } from "@kaesava/types";

export async function getSubscriptionStatus(
  db: DbOrTx,
  tenantId: string
): Promise<TSubscriptionStatusDto> {
  const [tenant] = await db
    .select({
      subscriptionStatus: tenants.subscriptionStatus,
      trialEndsAt: tenants.trialEndsAt,
      subscriptionEndsAt: tenants.subscriptionEndsAt,
      gracePeriodEndsAt: tenants.gracePeriodEndsAt,
      cancelAtPeriodEnd: tenants.cancelAtPeriodEnd,
      planType: tenants.planType,
      nextBillingAt: tenants.nextBillingAt,
    })
    .from(tenants)
    .where(eq(tenants.id, tenantId))
    .limit(1);

  if (!tenant) {
    throw new Error(`Tenant not found: ${tenantId}`);
  }

  let rawStatus = tenant.subscriptionStatus || "TRIAL_ACTIVE";
  const now = new Date();

  // If status is TRIAL_ACTIVE, check if trial period has elapsed
  if (rawStatus === "TRIAL_ACTIVE" && tenant.trialEndsAt) {
    const trialExpiry = new Date(tenant.trialEndsAt);
    if (now > trialExpiry) {
      rawStatus = "TRIAL_EXPIRED";
      await db
        .update(tenants)
        .set({ subscriptionStatus: "TRIAL_EXPIRED", premiumEnabled: false, updatedAt: now })
        .where(eq(tenants.id, tenantId));
    }
  }

  // Reactivate trial if marked expired but trialEndsAt is in the future
  if (rawStatus === "TRIAL_EXPIRED" && tenant.trialEndsAt) {
    const trialExpiry = new Date(tenant.trialEndsAt);
    if (now <= trialExpiry) {
      rawStatus = "TRIAL_ACTIVE";
      await db
        .update(tenants)
        .set({ subscriptionStatus: "TRIAL_ACTIVE", premiumEnabled: true, updatedAt: now })
        .where(eq(tenants.id, tenantId));
    }
  }

  // Normalize legacy TRIAL_GRACE records directly to TRIAL_EXPIRED
  if (rawStatus === "TRIAL_GRACE") {
    rawStatus = "TRIAL_EXPIRED";
    await db
      .update(tenants)
      .set({ subscriptionStatus: "TRIAL_EXPIRED", premiumEnabled: false, updatedAt: now })
      .where(eq(tenants.id, tenantId));
  }

  // If status is SUBSCRIBED but scheduled for cancellation and period has ended
  if (rawStatus === "SUBSCRIBED" && tenant.cancelAtPeriodEnd && tenant.subscriptionEndsAt) {
    const periodEnd = new Date(tenant.subscriptionEndsAt);
    if (now > periodEnd) {
      rawStatus = "TRIAL_EXPIRED";
      await db
        .update(tenants)
        .set({ subscriptionStatus: "TRIAL_EXPIRED", premiumEnabled: false, updatedAt: now })
        .where(eq(tenants.id, tenantId));
    }
  }

  const status = rawStatus as TSubscriptionStatusDto["status"];
  const daysRemainingInTrial = tenant.trialEndsAt
    ? Math.max(0, Math.ceil((new Date(tenant.trialEndsAt).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
    : null;

  const isSubscribed = status === "SUBSCRIBED";
  const isPaused = status === "PAUSED";
  const isGracePeriod = Boolean(
    status === "PAST_DUE" &&
    tenant.gracePeriodEndsAt &&
    now <= new Date(tenant.gracePeriodEndsAt)
  );
  const isTrialActive =
    !isPaused &&
    (status === "TRIAL_ACTIVE" || (!isSubscribed && Boolean(tenant.trialEndsAt && now <= new Date(tenant.trialEndsAt)))) &&
    (daysRemainingInTrial === null || daysRemainingInTrial > 0);
  const isTrialExpired =
    !isSubscribed &&
    !isPaused &&
    !isTrialActive &&
    !isGracePeriod &&
    (status === "TRIAL_EXPIRED" || Boolean(tenant.trialEndsAt && now > new Date(tenant.trialEndsAt)));

  const parsedPlan = PlanKeySchema.safeParse(tenant.planType);

  return SubscriptionStatusDto.parse({
    status,
    trialEndsAt: tenant.trialEndsAt ? new Date(tenant.trialEndsAt) : null,
    subscriptionEndsAt: tenant.subscriptionEndsAt ? new Date(tenant.subscriptionEndsAt) : null,
    gracePeriodEndsAt: tenant.gracePeriodEndsAt ? new Date(tenant.gracePeriodEndsAt) : null,
    isTrialActive,
    isTrialExpired,
    isGracePeriod,
    isSubscribed,
    isPastDue: status === "PAST_DUE",
    isPaused,
    isDeactivated: status === "DEACTIVATED",
    daysRemainingInTrial,
    cancelAtPeriodEnd: tenant.cancelAtPeriodEnd ?? false,
    planType: parsedPlan.success ? parsedPlan.data : null,
    nextBillingAt: tenant.nextBillingAt ? new Date(tenant.nextBillingAt) : null,
  });
}

