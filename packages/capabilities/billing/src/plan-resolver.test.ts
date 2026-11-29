import { describe, it, expect } from "vitest";
import type Stripe from "stripe";
import { registerAppManifest } from "@kaesava/config";
import { deriveStripeSubscriptionState, resolvePlanKeyFromStripe } from "./plan-resolver.js";

const TEST_APP_ID = "11111111-1111-4111-8111-111111111111";

registerAppManifest({
  id: TEST_APP_ID,
  name: "Test Trade App",
  slug: "test-trade-app",
  trialDays: 14,
  branding: {
    companyName: "Kaesava AU",
    primaryDomain: "test.kaesava.au",
    appUrl: "https://test.kaesava.au",
    apiUrl: "https://api.test.kaesava.au",
    deepLinkScheme: "test://",
    supportEmail: "info@test.kaesava.au",
    fromEmail: "Test <info@test.kaesava.au>",
    logoUrl: "https://test.kaesava.au/logo.png",
  },
  terminology: { tenantSingular: "Business", tenantPlural: "Businesses", memberSingular: "Member" },
  billing: {
    priceIds: {
      solo_monthly: "price_solo_m",
      solo_annual: "price_solo_y",
      founding_crew_annual: "price_founding_y",
      small_crew_annual: "price_crew_y",
    },
  },
  allowedRedirectHosts: ["kaesava.au"],
  features: {
    premiumEnabled: false,
    offlineSync: false,
    foundingMemberPromo: true,
    aiAssistant: false,
    privateMode: false,
    fileNotes: false,
  },
});

describe("plan-resolver", () => {
  it("preserves metadata planType when price matches manifest", () => {
    expect(
      resolvePlanKeyFromStripe({
        appId: TEST_APP_ID,
        priceId: "price_founding_y",
        metadataPlanType: "founding_crew_annual",
        interval: "year",
      })
    ).toBe("founding_crew_annual");
  });

  it("reverse-matches updated Stripe priceId when user switches plan in Customer Portal", () => {
    expect(
      resolvePlanKeyFromStripe({
        appId: TEST_APP_ID,
        priceId: "price_crew_y",
        metadataPlanType: "solo_monthly",
        interval: "year",
      })
    ).toBe("small_crew_annual");
  });

  it("maps paused status and pause_collection to PAUSED read-only state", () => {
    const now = new Date("2026-11-29T00:00:00Z");
    const pausedSub = {
      status: "paused",
      cancel_at_period_end: false,
      current_period_end: Math.floor(now.getTime() / 1000) + 86400 * 10,
      pause_collection: null,
    } as unknown as Stripe.Subscription;

    const pausedState = deriveStripeSubscriptionState(pausedSub, now);
    expect(pausedState.subscriptionStatus).toBe("PAUSED");
    expect(pausedState.premiumEnabled).toBe(false);
    expect(pausedState.nextBillingAt).toBeNull();

    const pauseCollectionSub = {
      status: "active",
      cancel_at_period_end: false,
      current_period_end: Math.floor(now.getTime() / 1000) + 86400 * 10,
      pause_collection: { behavior: "void" },
    } as unknown as Stripe.Subscription;

    const pauseCollectionState = deriveStripeSubscriptionState(pauseCollectionSub, now);
    expect(pauseCollectionState.subscriptionStatus).toBe("PAUSED");
    expect(pauseCollectionState.premiumEnabled).toBe(false);
  });
});
