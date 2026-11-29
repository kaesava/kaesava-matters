import type { SeedDb } from "./neon-auth-setup.js";

export interface SeedUsers {
  userId: string;
  snehaUserId: string;
  raehanUserId: string;
  testerUserId: string;
  emails: {
    kaesava: string;
    sneha: string;
    raehan: string;
    tester: string;
  };
}

export interface AppSeedContext {
  db: SeedDb;
  isProd: boolean;
  envLabel: string;
  now: Date;
  users: SeedUsers;
}

export interface AppSeedDefinition {
  slug: string;
  appId: string;
  name: string;
  seed: (ctx: AppSeedContext) => Promise<void>;
}
