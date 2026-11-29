import Stripe from "stripe";
import { type DbOrTx } from "@kaesava/db/rings/capabilities";
import { activateSubscriptionCommand } from "../../commands/activate-subscription.js";
import { resolvePlanKeyFromStripe } from "../../plan-resolver.js";
import { resolveTenantId } from "./resolve-tenant.js";

export async function handleCheckoutSessionCompleted(
  session: Stripe.Checkout.Session,
  stripe: Stripe,
  db: DbOrTx
): Promise<void> {
  const rawTenantId = session.client_reference_id || (session.metadata && session.metadata.tenantId);

  if (session.subscription && session.customer) {
    const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
    const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id || "";
    const tenantId = await resolveTenantId(db, rawTenantId, customerId, subscriptionId);

    if (tenantId) {
      const sub = await stripe.subscriptions.retrieve(subscriptionId);
      const itemPrice = sub.items.data[0]?.price;
      const priceId = itemPrice?.id || "";
      const planType = resolvePlanKeyFromStripe({
        appId: session.metadata?.appId,
        priceId,
        metadataPlanType: session.metadata?.planType,
        interval: itemPrice?.recurring?.interval,
      });
      const currentPeriodEnd = sub.current_period_end
        ? new Date(sub.current_period_end * 1000)
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      await activateSubscriptionCommand(db, {
        tenantId,
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscriptionId,
        stripePriceId: priceId,
        subscriptionEndsAt: currentPeriodEnd,
        planType,
      });
    }
  }
}
