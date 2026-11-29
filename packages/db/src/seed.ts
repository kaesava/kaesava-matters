import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import dotenv from "dotenv";
import { seedCommonUsers } from "./seeds/common-users.js";
import { resolveAppSeeds } from "./seeds/apps/index.js";

if (!process.env.DATABASE_URL) {
  dotenv.config({ path: "../../.env.development" });
}

function createDbClient(connectionString: string) {
  const sqlClient = neon(connectionString);
  return drizzle(sqlClient);
}

function parseAppSlugArg(argv: string[]): string | undefined {
  const flag = argv.find((arg) => arg.startsWith("--app="));
  if (flag) {
    return flag.slice("--app=".length).trim() || undefined;
  }
  return process.env.SEED_APP?.trim() || undefined;
}

export async function seedDatabase(
  connectionString: string,
  envLabel: string,
  appSlug?: string
) {
  const selectedApps = resolveAppSeeds(appSlug);
  const targetLabel = appSlug ? `app=${appSlug}` : "all apps";
  console.log(`\n🌱 Seeding database for [${envLabel}] (${targetLabel})...`);

  const db = createDbClient(connectionString);
  const isProd = envLabel === "production" || connectionString.includes("ep-spring-snow");

  const authUrl =
    process.env.NEON_AUTH_BASE_URL ||
    process.env.NEXT_PUBLIC_NEON_AUTH_URL ||
    (isProd
      ? "https://ep-spring-snow-a70f61xz.neonauth.ap-southeast-2.aws.neon.tech/neondb/auth"
      : "https://ep-icy-resonance-a7s94hg4.neonauth.ap-southeast-2.aws.neon.tech/neondb/auth");
  const originUrl = isProd ? "https://moneymatters.kaesava.au" : "http://localhost:3000";

  // 1. Common shared users across all apps
  const users = await seedCommonUsers(db, isProd, authUrl, originUrl);
  const now = new Date();

  // 2. Per-app seeds
  for (const appSeed of selectedApps) {
    await appSeed.seed({ db, isProd, envLabel, now, users });
  }

  console.log(`🎉 Seed data successfully populated for [${envLabel}] (${targetLabel})!`);
}

async function seed() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const envLabel = process.env.NODE_ENV || "development";
  const appSlug = parseAppSlugArg(process.argv.slice(2));
  await seedDatabase(connectionString, envLabel, appSlug);
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
