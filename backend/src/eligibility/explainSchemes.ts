import type { SchemeDef } from "../data/schemeTypes";
import { describeReason } from "../rules/describe";
import type { Profile, Tri } from "../rules/evaluate";
import { explainRule, type Reason } from "../rules/explain";
import { resolveRule } from "../rules/resolve";
import type { FieldDef } from "../rules/types";
import { applicableSchemes } from "./evaluateSchemes";

export interface SchemeExplanation {
  id: string;
  name: string;
  level: "central" | "state";
  result: Tri;
  /** English lines: conditions met (pass) or not met (fail). Empty when unknown. */
  because: string[];
  /** The same conditions without text, for clients that translate them. */
  reasons: Reason[];
  /** Profile fields still needed to settle an unknown result. */
  needs: string[];
}

export interface Question {
  field: string;
  label: string;
  /** Schemes that this answer can still settle. */
  schemeIds: string[];
}

export function explainSchemes(
  schemes: readonly SchemeDef[],
  profile: Profile,
  stateCode: string,
  fields: ReadonlyMap<string, FieldDef>,
): SchemeExplanation[] {
  const byId = new Map(schemes.map((s) => [s.id, s] as const));
  return applicableSchemes(schemes, stateCode).map((s) => {
    const e = explainRule(resolveRule(s.id, byId), profile);
    const mode = e.result === "pass" ? "met" : "unmet";
    return {
      id: s.id,
      name: s.name,
      level: s.level,
      result: e.result,
      because: e.reasons.map((r) => describeReason(r, fields, mode)),
      reasons: e.reasons,
      needs: e.needs,
    };
  });
}

/** Unanswered fields, most useful first (settles the most schemes), then in the order the rules first ask for them. */
export function nextQuestions(
  explanations: readonly SchemeExplanation[],
  fields: ReadonlyMap<string, FieldDef>,
): Question[] {
  const schemesByField = new Map<string, string[]>();
  for (const e of explanations) {
    for (const field of e.needs)
      schemesByField.set(field, [...(schemesByField.get(field) ?? []), e.id]);
  }
  return [...schemesByField.entries()]
    .map(([field, schemeIds]) => ({ field, label: fields.get(field)?.label ?? field, schemeIds }))
    .sort((a, b) => b.schemeIds.length - a.schemeIds.length);
}
