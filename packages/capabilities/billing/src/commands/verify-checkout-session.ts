/**
 * Synchronously verifies a completed Stripe Checkout session upon customer redirect to /subscription/success.
 * Immediately activates the subscription and records initial invoice without waiting for webhooks.
 */
import Stripe from "stripe";
import { billingInvoices, type DbOrTx } from "@kaesava/db/rings/capabilities";
import { validateEnv, resolveAppConfigOrDefault } from "@kaesava/config";
import { z } from "zod";
import { activateSubscriptionCommand } from "./activate-subscription.js";
import { resolvePlanKeyFromStripe } from "../plan-resolver.js";

const sessionIdSchema = z.string().regex(/^cs_(test|live)_[A-Za-z0-9]+$/);

export async function verifyCheckoutSessionCommand(
  db: DbOrTx,
  tenantId: string,
  sessionId: string
): Promise<{ verified: boolean; subscriptionStatus: "SUBSCRIBED" | "TRIAL_ACTIVE" }> {
  const cleanSessionId = sessionIdSchema.parse(sessionId);

  const env = validateEnv();
  const stripeSecretKey = env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY;
  if (!stripeSecretKey) {
    throw new Error("Stripe secret key is not configured.");
  }

  const stripe = new Stripe(stripeSecretKey, {
    httpClient: Stripe.createFetchHttpClient(),
  });

  const session = await stripe.checkout.sessions.retrieve(cleanSessionId, {
    expand: ["subscription", "invoice"],
  });

  const sessionTenantId = session.client_reference_id || session.metadata?.tenantId;
  if (!sessionTenantId || sessionTenantId !== tenantId) {
    throw new Error("Stripe checkout session does not belong to this workspace.");
  }

  const isComplete = session.status === "complete";
  if (!isComplete) {
    return { verified: false, subscriptionStatus: "TRIAL_ACTIVE" };
  }

  const subscriptionObj = typeof session.subscription === "object" ? session.subscription : null;
  const subscriptionId = typeof session.subscription === "string" ? session.subscription : subscriptionObj?.id || "";
  const customerId =
    typeof session.customer === "string"
      ? session.customer
      : (session.customer as Stripe.Customer | Stripe.DeletedCustomer | null)?.id ?? "";

  let currentPeriodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  let priceId = "";
  let interval: string | null = null;

  if (subscriptionObj) {
    const itemPrice = subscriptionObj.items.data[0]?.price;
    priceId = itemPrice?.id || "";
    interval = itemPrice?.recurring?.interval ?? null;
    if (subscriptionObj.current_period_end) {
      currentPeriodEnd = new Date(subscriptionObj.current_period_end * 1000);
    }
  } else if (subscriptionId) {
    const sub = await stripe.subscriptions.retrieve(subscriptionId);
    const itemPrice = sub.items.data[0]?.price;
    priceId = itemPrice?.id || "";
    interval = itemPrice?.recurring?.interval ?? null;
    if (sub.current_period_end) {
      currentPeriodEnd = new Date(sub.current_period_end * 1000);
    }
  }

  const planType = resolvePlanKeyFromStripe({
    appId: session.metadata?.appId,
    priceId,
    metadataPlanType: session.metadata?.planType,
    interval,
  });

  await activateSubscriptionCommand(db, {
    tenantId,
    stripeCustomerId: customerId,
    stripeSubscriptionId: subscriptionId,
    stripePriceId: priceId,
    subscriptionEndsAt: currentPeriodEnd,
    planType,
  });

  // Record initial invoice if available
  const invoiceObj = typeof session.invoice === "object" ? (session.invoice as Stripe.Invoice) : null;
  if (invoiceObj && invoiceObj.id) {
    await db
      .insert(billingInvoices)
      .values({
        tenantId,
        appId: resolveAppConfigOrDefault(session.metadata?.appId).id,
        stripeInvoiceId: invoiceObj.id,
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscriptionId || null,
        amountPaid: ((invoiceObj.amount_paid || 0) / 100).toFixed(2),
        currency: (invoiceObj.currency || "aud").toUpperCase(),
        status: invoiceObj.status || "open",
        paidAt: invoiceObj.status_transitions?.paid_at
          ? new Date(invoiceObj.status_transitions.paid_at * 1000)
          : invoiceObj.status === "paid"
          ? new Date()
          : null,
        periodStart: invoiceObj.period_start ? new Date(invoiceObj.period_start * 1000) : null,
        periodEnd: invoiceObj.period_end ? new Date(invoiceObj.period_end * 1000) : null,
        invoicePdfUrl: invoiceObj.invoice_pdf || null,
        hostedInvoiceUrl: invoiceObj.hosted_invoice_url || null,
      })
      .onConflictDoUpdate({
        target: billingInvoices.stripeInvoiceId,
        set: {
          status: invoiceObj.status || "open",
          amountPaid: ((invoiceObj.amount_paid || 0) / 100).toFixed(2),
          paidAt: invoiceObj.status_transitions?.paid_at
            ? new Date(invoiceObj.status_transitions.paid_at * 1000)
            : invoiceObj.status === "paid"
            ? new Date()
            : null,
          invoicePdfUrl: invoiceObj.invoice_pdf || null,
          hostedInvoiceUrl: invoiceObj.hosted_invoice_url || null,
          updatedAt: new Date(),
        },
      });
  }

  return { verified: true, subscriptionStatus: "SUBSCRIBED" };
}
