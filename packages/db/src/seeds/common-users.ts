import { userPreferences } from "@kaesava/db";
import { ensureNeonAuthUser, cleanupTables, type SeedDb } from "./neon-auth-setup.js";
import type { SeedUsers } from "./types.js";

const DEFAULT_PREF_APP_ID = "00000000-0000-4000-8000-000000000001";

export async function seedCommonUsers(
  db: SeedDb,
  isProd: boolean,
  authUrl: string,
  originUrl: string
): Promise<SeedUsers> {
  const kaesavaEmail = "kaesava@gmail.com";
  const kaesavaPassword = process.env.SEED_ADMIN_PASSWORD || (isProd ? crypto.randomUUID() : "Password123!");
  const userId = await ensureNeonAuthUser(
    db,
    authUrl,
    originUrl,
    kaesavaEmail,
    kaesavaPassword,
    "Kaesava",
    "d3b07384-d113-4ec4-a5a4-000000000001"
  );

  const snehaEmail = "snehaparkhi@gmail.com";
  const snehaPassword = process.env.SEED_PARTNER_PASSWORD || (isProd ? crypto.randomUUID() : "Password123!");
  const snehaUserId = await ensureNeonAuthUser(
    db,
    authUrl,
    originUrl,
    snehaEmail,
    snehaPassword,
    "Sneha",
    "d3b07384-d113-4ec4-a5a4-000000000004"
  );

  const raehanEmail = "raehankaesava@gmail.com";
  const raehanPassword = process.env.SEED_MEMBER_PASSWORD || (isProd ? crypto.randomUUID() : "Password123!");
  const raehanUserId = await ensureNeonAuthUser(
    db,
    authUrl,
    originUrl,
    raehanEmail,
    raehanPassword,
    "Raehan Kaesava",
    "d3b07384-d113-4ec4-a5a4-000000000003"
  );

  const testerEmail = "tester-play@kaesava.au";
  const testerPassword = process.env.SEED_TESTER_PASSWORD || (isProd ? crypto.randomUUID() : "Password123!");
  const testerUserId = await ensureNeonAuthUser(
    db,
    authUrl,
    originUrl,
    testerEmail,
    testerPassword,
    "Play Store Tester",
    "d3b07384-d113-4ec4-a5a4-000000000002"
  );

  await cleanupTables(db, isProd, [userId, snehaUserId, raehanUserId, testerUserId]);

  await db
    .insert(userPreferences)
    .values([
      { userId, appId: DEFAULT_PREF_APP_ID, showIcons: true, createdBy: userId, updatedBy: userId },
      { userId: snehaUserId, appId: DEFAULT_PREF_APP_ID, showIcons: true, createdBy: snehaUserId, updatedBy: snehaUserId },
      { userId: raehanUserId, appId: DEFAULT_PREF_APP_ID, showIcons: true, createdBy: raehanUserId, updatedBy: raehanUserId },
      { userId: testerUserId, appId: DEFAULT_PREF_APP_ID, showIcons: true, createdBy: testerUserId, updatedBy: testerUserId },
    ])
    .onConflictDoNothing();

  return {
    userId,
    snehaUserId,
    raehanUserId,
    testerUserId,
    emails: {
      kaesava: kaesavaEmail,
      sneha: snehaEmail,
      raehan: raehanEmail,
      tester: testerEmail,
    },
  };
}
