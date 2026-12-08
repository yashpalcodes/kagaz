import type { SchemeDef } from "../data/schemeTypes";

/** Two schemes whose benefits cannot be combined. The ids are sorted. */
export interface Conflict {
  schemes: [string, string];
}

/**
 * Pairs among `ids` where one scheme excludes the other. Exclusions are symmetric.
 * `replacedBy` maps a central scheme to the state overlay that replaces it, so an exclusion
 * that names the central scheme applies to the overlay the family actually sees.
 */
export function findConflicts(
  schemes: readonly SchemeDef[],
  ids: readonly string[],
  replacedBy: ReadonlyMap<string, string> = new Map(),
): Conflict[] {
  const byId = new Map(schemes.map((s) => [s.id, s] as const));
  const inScope = new Set(ids);
  const seen = new Set<string>();
  const found: Conflict[] = [];

  for (const id of ids) {
    for (const other of byId.get(id)?.excludes ?? []) {
      const target = replacedBy.get(other) ?? other;
      if (target === id || !inScope.has(target)) continue;
      const pair = [id, target].sort() as [string, string];
      const key = pair.join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({ schemes: pair });
    }
  }
  return found.sort((a, b) => a.schemes.join("|").localeCompare(b.schemes.join("|")));
}
