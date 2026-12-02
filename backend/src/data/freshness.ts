import type { ScopedScheme } from "./schemeTypes";

export const DEFAULT_MAX_AGE_DAYS = 180;

export interface FreshnessEntry {
  id: string;
  name: string;
  scope: string;
  category: string;
  sourceUrl: string;
  lastVerified: string;
  ageDays: number;
  stale: boolean;
}

/** Age of each scheme's last verification, oldest first. Stale means older than maxAgeDays. */
export function checkFreshness(
  items: readonly ScopedScheme[],
  today = new Date(),
  maxAgeDays = DEFAULT_MAX_AGE_DAYS,
): FreshnessEntry[] {
  return items
    .map(({ scope, scheme }) => {
      const verified = new Date(`${scheme.last_verified}T00:00:00Z`);
      const ageDays = Math.floor((today.getTime() - verified.getTime()) / 86_400_000);
      return {
        id: scheme.id,
        name: scheme.name,
        scope,
        category: scheme.category,
        sourceUrl: scheme.source_url,
        lastVerified: scheme.last_verified,
        ageDays,
        stale: ageDays > maxAgeDays,
      };
    })
    .sort((a, b) => b.ageDays - a.ageDays);
}
