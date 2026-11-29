import { z } from "zod";
import { registerAppManifest } from "@kaesava/config";

export const TradieFeatureFlagsSchema = z.object({
  accountingSync: z.boolean().default(true),
  receiptOcr: z.boolean().default(true),
  smsComms: z.boolean().default(true),
  reviewBooster: z.boolean().default(true),
  payToPayments: z.boolean().default(true),
});

export type TradieFeatureFlags = z.infer<typeof TradieFeatureFlagsSchema>;

export const TRADIE_MATTERS_APP_ID = "5cb11fa2-7faf-49d3-9e3a-01f14d2a7b99";

export const TRADIE_BILLING_TIERS = {
  SOLO: {
    key: "SOLO",
    label: "Solo",
    monthlyPrice: "$9.95",
    annualPrice: "$99",
    maxActiveSeats: 1,
    freeViewerSeats: 1,
  },
  FOUNDING_CREW: {
    key: "FOUNDING_CREW",
    label: "Founding Crew",
    monthlyPrice: "$9.95",
    annualPrice: "$99",
    maxActiveSeats: 5,
    freeViewerSeats: 1,
    capLimit: 250,
  },
  SMALL_CREW: {
    key: "SMALL_CREW",
    label: "Small Crew",
    monthlyPrice: "$24.95",
    annualPrice: "$249",
    maxActiveSeats: 5,
    freeViewerSeats: 1,
  },
} as const;

export function registerTradieMattersApp(): void {
  registerAppManifest({
    id: TRADIE_MATTERS_APP_ID,
    name: "Tradie Matters",
    slug: "tradie-matters",
    trialDays: 14,
    maxOwnedTenantsPerUser: 1,
    storageKeyPrefix: "tradie_matters",
    authStoragePrefix: "tradie-matters",
    easProjectId: "6a112897-a327-4ed6-9b37-3cc4990a762b",
    inngestAppId: "tradie-matters-api-service",
    roles: [
      { key: "OWNER", label: "Owner", baseRole: "OWNER" },
      { key: "ADMIN", label: "Admin", baseRole: "MEMBER" },
      { key: "TRADIE", label: "Tradie", baseRole: "MEMBER" },
      { key: "BOOKKEEPER", label: "Bookkeeper", baseRole: "VIEWER" },
    ],
    branding: {
      companyName: "Kaesava AU",
      primaryDomain: "tradiematters.kaesava.au",
      appUrl: "https://tradiematters.kaesava.au",
      apiUrl: "https://api.tradiematters.kaesava.au",
      deepLinkScheme: "tradiematters://",
      supportEmail: "info@tradiematters.kaesava.au",
      fromEmail: "Tradie Matters <info@tradiematters.kaesava.au>",
      logoUrl: "https://tradiematters.kaesava.au/icon-192x192.png",
      legalAddress: "VIC 3030, Australia",
      signInPath: "/sign-in",
    },
    terminology: {
      tenantSingular: "Business",
      tenantPlural: "Businesses",
      memberSingular: "Team Member",
    },
    billing: {
      foundingCapLimit: TRADIE_BILLING_TIERS.FOUNDING_CREW.capLimit,
      planLabels: {
        solo_monthly: "Solo — Monthly",
        solo_annual: "Solo — Annual",
        founding_crew_monthly: "Founding Crew — Monthly",
        founding_crew_annual: "Founding Crew — Annual",
        small_crew_monthly: "Small Crew — Monthly",
        small_crew_annual: "Small Crew — Annual",
      },
      tiers: {
        SOLO: {
          maxActiveSeats: TRADIE_BILLING_TIERS.SOLO.maxActiveSeats,
          freeViewerSeats: TRADIE_BILLING_TIERS.SOLO.freeViewerSeats,
        },
        FOUNDING_CREW: {
          maxActiveSeats: TRADIE_BILLING_TIERS.FOUNDING_CREW.maxActiveSeats,
          freeViewerSeats: TRADIE_BILLING_TIERS.FOUNDING_CREW.freeViewerSeats,
        },
        SMALL_CREW: {
          maxActiveSeats: TRADIE_BILLING_TIERS.SMALL_CREW.maxActiveSeats,
          freeViewerSeats: TRADIE_BILLING_TIERS.SMALL_CREW.freeViewerSeats,
        },
      },
      displayPrices: {
        monthly: "$9.95/mo",
        annual: "$99/yr",
        foundingAnnual: "$99/yr",
      },
      priceIds: {
        solo_monthly: process.env.STRIPE_PRICE_TM_SOLO_MONTHLY || process.env.STRIPE_PRICE_MONTHLY,
        solo_annual: process.env.STRIPE_PRICE_TM_SOLO_ANNUAL || process.env.STRIPE_PRICE_ANNUAL,
        founding_crew_monthly:
          process.env.STRIPE_PRICE_TM_FOUNDING_CREW_MONTHLY || process.env.STRIPE_PRICE_MONTHLY,
        founding_crew_annual:
          process.env.STRIPE_PRICE_TM_FOUNDING_CREW_ANNUAL || process.env.STRIPE_PRICE_FOUNDING_ANNUAL,
        small_crew_monthly:
          process.env.STRIPE_PRICE_TM_SMALL_CREW_MONTHLY || process.env.STRIPE_PRICE_MONTHLY,
        small_crew_annual:
          process.env.STRIPE_PRICE_TM_SMALL_CREW_ANNUAL || process.env.STRIPE_PRICE_ANNUAL,
        sms_pack_100: process.env.STRIPE_PRICE_TM_SMS_PACK_100,
        sms_pack_500: process.env.STRIPE_PRICE_TM_SMS_PACK_500,
      },
    },
    allowedRedirectHosts: ["kaesava.au", ".kaesava.au", "localhost", "127.0.0.1"],
    features: {
      premiumEnabled: false,
      memberInvite: true,
      offlineSync: true,
      foundingMemberPromo: true,
      aiAssistant: false,
      privateMode: false,
      fileNotes: true,
      appFlags: {
        accountingSync: true,
        receiptOcr: true,
        smsComms: true,
        reviewBooster: true,
        payToPayments: true,
      },
    },
  });
}
