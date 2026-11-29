import type { SubscriptionStatusDto } from "@kaesava/types";

export type BillingStatusInput = Omit<
  SubscriptionStatusDto,
  "trialEndsAt" | "subscriptionEndsAt" | "gracePeriodEndsAt" | "nextBillingAt"
> & {
  trialEndsAt?: Date | string | null;
  subscriptionEndsAt?: Date | string | null;
  gracePeriodEndsAt?: Date | string | null;
  nextBillingAt?: Date | string | null;
};
