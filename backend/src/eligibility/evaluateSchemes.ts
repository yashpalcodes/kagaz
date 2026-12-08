import type { SchemeDef } from "../data/schemeTypes";
import { evaluateRule, type Profile, type Tri } from "../rules/evaluate";
import { resolveRule } from "../rules/resolve";

export interface SchemeResult {
  id: string;
  name: string;
  level: "central" | "state";
  result: Tri;
}

/** A central scheme that a state version replaces for one state. */
export interface Replacement {
  central: string;
  by: string;
}

/** Maps each central scheme to the state overlay that replaces it in the given state. */
export function replacementMap(
  schemes: readonly SchemeDef[],
  stateCode: string,
): Map<string, string> {
  const known = new Set(schemes.map((s) => s.id));
  const map = new Map<string, string>();
  for (const s of schemes) {
    if (s.level === "state" && s.state === stateCode && s.extends && known.has(s.extends)) {
      map.set(s.extends, s.id);
    }
  }
  return map;
}

/** The replacements as a list, sorted by the id of the state scheme. */
export function listReplacements(map: ReadonlyMap<string, string>): Replacement[] {
  return [...map]
    .map(([central, by]) => ({ central, by }))
    .sort((a, b) => a.by.localeCompare(b.by));
}

/**
 * Schemes that apply in a state: its own state schemes, plus every central scheme that the
 * state has not replaced with an overlay (a state scheme that "extends" it).
 */
export function applicableSchemes(schemes: readonly SchemeDef[], stateCode: string): SchemeDef[] {
  const replaced = replacementMap(schemes, stateCode);
  return schemes.filter((s) =>
    s.level === "central" ? !replaced.has(s.id) : s.state === stateCode,
  );
}

/** Evaluates every applicable scheme, with overlays resolved, against one profile. */
export function evaluateSchemes(
  schemes: readonly SchemeDef[],
  profile: Profile,
  stateCode: string,
): SchemeResult[] {
  const byId = new Map(schemes.map((s) => [s.id, s] as const));
  return applicableSchemes(schemes, stateCode).map((s) => ({
    id: s.id,
    name: s.name,
    level: s.level,
    result: evaluateRule(resolveRule(s.id, byId), profile),
  }));
}
