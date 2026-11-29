import type Stripe from "stripe";
import { resolveAppConfigOrDefault } from "@kaesava/config";
import { PlanKeySchema } from "@kaesava/types";

export function resolvePlanKeyFromStripe(params: {
  appId?: string | null;
  priceId?: string | null;
  metadataPlanType?: string | null;
  interval?: string | null;
}): string {
  const app = resolveAppConfigOrDefault(params.appId);
  const priceIds = app.billing?.priceIds;
  const parsedMeta = PlanKeySchema.safeParse(params.metadataPlanType);
  const metaKey = parsedMeta.success ? parsedMeta.data : null;

  if (metaKey && params.priceId && priceIds?.[metaKey] === params.priceId) {
    return metaKey;
  }

  if (params.priceId && priceIds) {
    const matched = Object.entries(priceIds).find(([, id]) => id === params.priceId);
    if (matched) return matched[0] === "foundingAnnual" ? "founding" : matched[0];
  }

  if (metaKey) return metaKey;
  return params.interval === "month" ? "monthly" : "annual";
}

export function deriveStripeSubscriptionState(
  sub: Stripe.Subscription,
  now: Date
): {
  subscriptionStatus: "SUBSCRIBED" | "PAST_DUE" | "PAUSED" | "TRIAL_EXPIRED";
  premiumEnabled: boolean;
  cancelAtPeriodEnd: boolean;
  subscriptionEndsAt: Date | null;
  nextBillingAt: Date | null;
} {
  const cancelAtPeriodEnd = Boolean(sub.cancel_at_period_end);
  const subscriptionEndsAt = sub.current_period_end ? new Date(sub.current_period_end * 1000) : null;
  const isPaused = sub.status === "paused" || Boolean(sub.pause_collection);
  const nextBillingAt = cancelAtPeriodEnd || isPaused ? null : subscriptionEndsAt;

  if (isPaused) {
    return { subscriptionStatus: "PAUSED", premiumEnabled: false, cancelAtPeriodEnd, subscriptionEndsAt, nextBillingAt };
  }
  if (sub.status === "past_due" || sub.status === "unpaid") {
    return { subscriptionStatus: "PAST_DUE", premiumEnabled: false, cancelAtPeriodEnd, subscriptionEndsAt, nextBillingAt };
  }
  if (sub.status === "canceled" || (cancelAtPeriodEnd && subscriptionEndsAt && now > subscriptionEndsAt)) {
    return { subscriptionStatus: "TRIAL_EXPIRED", premiumEnabled: false, cancelAtPeriodEnd, subscriptionEndsAt, nextBillingAt };
  }
  return { subscriptionStatus: "SUBSCRIBED", premiumEnabled: true, cancelAtPeriodEnd, subscriptionEndsAt, nextBillingAt };
}
