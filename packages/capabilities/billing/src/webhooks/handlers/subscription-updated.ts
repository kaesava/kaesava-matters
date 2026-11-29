import Stripe from "stripe";
import { type DbOrTx, tenants } from "@kaesava/db/rings/capabilities";
import { eq } from "drizzle-orm";
import { deriveStripeSubscriptionState, resolvePlanKeyFromStripe } from "../../plan-resolver.js";
import { resolveTenantId } from "./resolve-tenant.js";

export async function handleSubscriptionUpdated(
  sub: Stripe.Subscription,
  db: DbOrTx
): Promise<void> {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id || "";
  const tenantId = await resolveTenantId(db, sub.metadata?.tenantId, customerId, sub.id);

  if (!tenantId) return;

  const now = new Date();
  const state = deriveStripeSubscriptionState(sub, now);
  const itemPrice = sub.items.data[0]?.price;
  const planType = resolvePlanKeyFromStripe({
    appId: sub.metadata?.appId,
    priceId: itemPrice?.id,
    metadataPlanType: sub.metadata?.planType,
    interval: itemPrice?.recurring?.interval,
  });

  await db
    .update(tenants)
    .set({
      subscriptionStatus: state.subscriptionStatus,
      premiumEnabled: state.premiumEnabled,
      cancelAtPeriodEnd: state.cancelAtPeriodEnd,
      subscriptionEndsAt: state.subscriptionEndsAt ?? undefined,
      nextBillingAt: state.nextBillingAt,
      stripeSubscriptionId: sub.id,
      ...(itemPrice?.id ? { stripePriceId: itemPrice.id } : {}),
      planType,
      updatedAt: now,
    })
    .where(eq(tenants.id, tenantId));
}

export async function handleSubscriptionDeleted(
  sub: Stripe.Subscription,
  db: DbOrTx
): Promise<void> {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id || "";
  const tenantId = await resolveTenantId(db, sub.metadata?.tenantId, customerId, sub.id);

  if (tenantId) {
    await db
      .update(tenants)
      .set({
        subscriptionStatus: "TRIAL_EXPIRED",
        premiumEnabled: false,
        updatedAt: new Date(),
      })
      .where(eq(tenants.id, tenantId));
  }
}
