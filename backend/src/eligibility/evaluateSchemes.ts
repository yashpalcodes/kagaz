import type { SchemeDef } from "../data/schemeTypes";
import { evaluateRule, type Profile, type Tri } from "../rules/evaluate";
import { resolveRule } from "../rules/resolve";

export interface SchemeResult {
  id: string;
  name: string;
  level: "central" | "state";
  result: Tri;
}

/**
 * Schemes that apply in a state: its own state schemes, plus every central scheme that the
 * state has not replaced with an overlay (a state scheme that "extends" it).
 */
export function applicableSchemes(schemes: readonly SchemeDef[], stateCode: string): SchemeDef[] {
  const replaced = new Set(
    schemes.flatMap((s) =>
      s.level === "state" && s.state === stateCode && s.extends ? [s.extends] : [],
    ),
  );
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
