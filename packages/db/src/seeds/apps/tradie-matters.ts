import { sql } from "drizzle-orm";
import {
  apps,
  tenants,
  tenantUserPreferences,
  tenantUsers,
} from "@kaesava/db";
import { DEFAULT_APP_FEATURE_FLAGS } from "@kaesava/types";
import type { AppSeedContext, AppSeedDefinition } from "../types.js";

const TRADIE_MATTERS_APP_ID = "5cb11fa2-7faf-49d3-9e3a-01f14d2a7b99";
const TRADIE_PRIMARY_TENANT_ID = "d3b07384-d113-4ec4-a5a4-000000000101";

async function seedTradieMatters({ db, now, users }: AppSeedContext): Promise<void> {
  const { userId } = users;
  const appId = TRADIE_MATTERS_APP_ID;

  // Clean up only Tradie Matters-scoped data so other apps remain untouched
  await db.execute(sql`DELETE FROM early_access_subscribers WHERE app_id = ${appId}`);
  await db.execute(sql`DELETE FROM tenants WHERE app_id = ${appId}`);

  // Ensure App Exists
  await db
    .insert(apps)
    .values({
      id: appId,
      name: "Tradie Matters",
      slug: "tradie-matters",
      featureFlags: DEFAULT_APP_FEATURE_FLAGS,
    })
    .onConflictDoUpdate({
      target: apps.id,
      set: {
        name: "Tradie Matters",
        slug: "tradie-matters",
        featureFlags: DEFAULT_APP_FEATURE_FLAGS,
        updatedAt: now,
      },
    });

  // Create baseline Tradie Matters tenant for the primary shared user
  const [tradieTenant] = await db
    .insert(tenants)
    .values({
      id: TRADIE_PRIMARY_TENANT_ID,
      name: "Kaesava Electrical & Plumbing",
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
      createdBy: userId,
      updatedBy: userId,
    })
    .returning();

  await db.insert(tenantUsers).values({
    tenantId: tradieTenant.id,
    userId,
    role: "OWNER" as const,
    inviteStatus: "ACCEPTED" as const,
    createdBy: userId,
    updatedBy: userId,
  });

  await db.insert(tenantUserPreferences).values({
    userId,
    tenantId: tradieTenant.id,
    appId,
    appPreferences: { [appId]: {} },
    createdBy: userId,
    updatedBy: userId,
  });

  console.log("  ✓ Seeded Tradie Matters");
}

export const tradieMattersSeed: AppSeedDefinition = {
  slug: "tradie-matters",
  appId: TRADIE_MATTERS_APP_ID,
  name: "Tradie Matters",
  seed: seedTradieMatters,
};
