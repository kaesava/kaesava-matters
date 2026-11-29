import type { AppSeedDefinition } from "../types.js";
import { moneyMattersSeed } from "./money-matters.js";
import { tradieMattersSeed } from "./tradie-matters.js";

export const APP_SEEDS: readonly AppSeedDefinition[] = [
  moneyMattersSeed,
  tradieMattersSeed,
];

export function resolveAppSeeds(appSlug?: string): readonly AppSeedDefinition[] {
  if (!appSlug) {
    return APP_SEEDS;
  }

  const matched = APP_SEEDS.find((entry) => entry.slug === appSlug);
  if (!matched) {
    const available = APP_SEEDS.map((entry) => entry.slug).join(", ");
    throw new Error(`Unknown app seed "${appSlug}". Available apps: ${available}`);
  }
  return [matched];
}
