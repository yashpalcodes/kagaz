import type { SchemeDef } from "../data/schemeTypes";
import type { Profile } from "../rules/evaluate";
import type { FieldDef } from "../rules/types";
import { listReplacements, replacementMap, type Replacement } from "./evaluateSchemes";
import {
  explainSchemes,
  nextQuestions,
  type Question,
  type SchemeExplanation,
} from "./explainSchemes";

export interface EligibilitySummary {
  state: string;
  eligible: SchemeExplanation[];
  possible: SchemeExplanation[];
  notEligible: SchemeExplanation[];
  /** Central schemes that a state version replaces for this state. */
  replaced: Replacement[];
  nextQuestions: Question[];
}

/** Eligibility only: results, reasons, replacements and the next questions. No document plan. */
export function summarizeEligibility(
  schemes: readonly SchemeDef[],
  profile: Profile,
  stateCode: string,
  fields: ReadonlyMap<string, FieldDef>,
): EligibilitySummary {
  const explanations = explainSchemes(schemes, profile, stateCode, fields);
  return {
    state: stateCode,
    eligible: explanations.filter((e) => e.result === "pass"),
    possible: explanations.filter((e) => e.result === "unknown"),
    notEligible: explanations.filter((e) => e.result === "fail"),
    replaced: listReplacements(replacementMap(schemes, stateCode)),
    nextQuestions: nextQuestions(explanations, fields),
  };
}
