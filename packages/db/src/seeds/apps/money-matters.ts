import { sql } from "drizzle-orm";
import {
  apps,
  billingInvoices,
  earlyAccessSubscribers,
  tenants,
  tenantUserPreferences,
  tenantUsers,
} from "@kaesava/db";
import { DEFAULT_APP_FEATURE_FLAGS } from "@kaesava/types";
import { seedSampleHousehold } from "../sample-household.js";
import { seedTesterHousehold } from "../tester-household.js";
import type { AppSeedContext, AppSeedDefinition } from "../types.js";

const MONEY_MATTERS_APP_ID = "01908bde-34bb-7b19-a178-574211bc93aa";

async function seedMoneyMatters({ db, now, users }: AppSeedContext): Promise<void> {
  const { userId, snehaUserId, raehanUserId, testerUserId, emails } = users;
  const appId = MONEY_MATTERS_APP_ID;

  // Clean up only Money Matters-scoped data so other apps remain untouched
  await db.execute(sql`DELETE FROM early_access_subscribers WHERE app_id = ${appId}`);
  await db.execute(sql`DELETE FROM tenants WHERE app_id = ${appId}`);

  // Ensure App Exists
  await db
    .insert(apps)
    .values({
      id: appId,
      name: "Money Matters",
      slug: "money-matters",
      featureFlags: DEFAULT_APP_FEATURE_FLAGS,
    })
    .onConflictDoUpdate({
      target: apps.id,
      set: {
        name: "Money Matters",
        slug: "money-matters",
        featureFlags: DEFAULT_APP_FEATURE_FLAGS,
        updatedAt: now,
      },
    });

  // Ensure Early Access Subscriber
  await db
    .insert(earlyAccessSubscribers)
    .values({
      appId,
      email: emails.kaesava,
    })
    .onConflictDoNothing();

  // Create Tenants
  const tenantId = "d3b07384-d113-4ec4-a5a4-000000000001";
  const raehanTenantId = "d3b07384-d113-4ec4-a5a4-000000000003";
  const testerTenantId = "d3b07384-d113-4ec4-a5a4-000000000002";

  const [household] = await db
    .insert(tenants)
    .values({
      id: tenantId,
      name: "Kaesava & Sneha Household",
      country: "AU",
      currency: "AUD",
      timezone: "Australia/Melbourne",
      premiumEnabled: true,
      subscriptionStatus: "SUBSCRIBED",
      trialStartedAt: new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000),
      trialEndsAt: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
      subscribedAt: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
      subscriptionEndsAt: new Date(now.getTime() + 335 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      appId,
      setupCompletedAt: now,
      setupStatus: "COMPLETED",
      createdBy: userId,
      updatedBy: userId,
    })
    .returning();

  const [raehanHousehold] = await db
    .insert(tenants)
    .values({
      id: raehanTenantId,
      name: "Raehan Independent Tenant",
      country: "AU",
      currency: "AUD",
      timezone: "Australia/Melbourne",
      premiumEnabled: true,
      subscriptionStatus: "TRIAL_ACTIVE",
      trialStartedAt: now,
      trialEndsAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      appId,
      setupCompletedAt: now,
      setupStatus: "COMPLETED",
      createdBy: raehanUserId,
      updatedBy: raehanUserId,
    })
    .returning();

  const [testerHousehold] = await db
    .insert(tenants)
    .values({
      id: testerTenantId,
      name: "Play Store Review Tenant",
      country: "AU",
      currency: "AUD",
      timezone: "Australia/Sydney",
      premiumEnabled: true,
      subscriptionStatus: "TRIAL_ACTIVE",
      trialStartedAt: now,
      trialEndsAt: new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
      appId,
      setupCompletedAt: now,
      setupStatus: "COMPLETED",
      createdBy: testerUserId,
      updatedBy: testerUserId,
    })
    .returning();

  // Tenant Users
  await db.insert(tenantUsers).values([
    { tenantId: household.id, userId, role: "OWNER" as const, inviteStatus: "ACCEPTED" as const, createdBy: userId, updatedBy: userId },
    { tenantId: household.id, userId: snehaUserId, inviteEmail: emails.sneha, role: "MEMBER" as const, inviteStatus: "ACCEPTED" as const, createdBy: userId, updatedBy: userId },
    { tenantId: household.id, userId: raehanUserId, inviteEmail: emails.raehan, role: "MEMBER" as const, inviteStatus: "ACCEPTED" as const, createdBy: userId, updatedBy: userId },
    {
      tenantId: household.id,
      userId: null,
      inviteEmail: "alex.accountant@example.com",
      role: "MEMBER" as const,
      inviteStatus: "PENDING" as const,
      inviteToken: "d3b07384-d113-4ec4-a5a4-000000000099",
      expiresAt: new Date(now.getTime() + 12 * 24 * 60 * 60 * 1000),
      createdBy: userId,
      updatedBy: userId,
    },
    { tenantId: raehanHousehold.id, userId: raehanUserId, role: "OWNER" as const, inviteStatus: "ACCEPTED" as const, createdBy: raehanUserId, updatedBy: raehanUserId },
    { tenantId: raehanHousehold.id, userId, inviteEmail: emails.kaesava, role: "MEMBER" as const, inviteStatus: "ACCEPTED" as const, createdBy: raehanUserId, updatedBy: raehanUserId },
    { tenantId: testerHousehold.id, userId: testerUserId, role: "OWNER" as const, inviteStatus: "ACCEPTED" as const, createdBy: testerUserId, updatedBy: testerUserId },
  ]);

  const defaultAppPrefs = {
    weekly_digest_email: true,
    weekly_digest_push: true,
    payday_alerts_email: true,
    payday_alerts_push: true,
    balance_nudge_email: true,
    balance_nudge_push: true,
  };

  await db.insert(tenantUserPreferences).values([
    { userId, tenantId, appId, appPreferences: { [appId]: defaultAppPrefs }, createdBy: userId, updatedBy: userId },
    { userId: snehaUserId, tenantId, appId, appPreferences: { [appId]: defaultAppPrefs }, createdBy: snehaUserId, updatedBy: snehaUserId },
    { userId: raehanUserId, tenantId: raehanTenantId, appId, appPreferences: { [appId]: defaultAppPrefs }, createdBy: raehanUserId, updatedBy: raehanUserId },
    { userId: testerUserId, tenantId: testerTenantId, appId, appPreferences: { [appId]: defaultAppPrefs }, createdBy: testerUserId, updatedBy: testerUserId },
  ]);

  // Seed sample billing invoice for subscribed household
  await db.insert(billingInvoices).values({
    tenantId: household.id,
    appId,
    stripeInvoiceId: "in_seed_fy27_001",
    stripeCustomerId: "cus_seed_kaesava_001",
    stripeSubscriptionId: "sub_seed_kaesava_001",
    amountPaid: "14.99",
    currency: "AUD",
    status: "paid",
    paidAt: new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000),
    periodStart: new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000),
    periodEnd: new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000),
    createdBy: userId,
    updatedBy: userId,
  });

  // Seed sample household financial data (bank accounts, envelopes, paydays, transactions)
  await seedSampleHousehold(db, {
    tenantId,
    appId,
    userId,
    snehaUserId,
    now,
  });

  // Seed Play Store Review tester household so reviewer sees realistic active data
  await seedTesterHousehold(db, {
    tenantId: testerTenantId,
    appId,
    userId: testerUserId,
    now,
  });

  console.log("  ✓ Seeded Money Matters");
}

export const moneyMattersSeed: AppSeedDefinition = {
  slug: "money-matters",
  appId: MONEY_MATTERS_APP_ID,
  name: "Money Matters",
  seed: seedMoneyMatters,
};
