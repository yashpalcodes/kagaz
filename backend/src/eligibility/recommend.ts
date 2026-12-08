import type { SchemeDef } from "../data/schemeTypes";
import type { DocumentGraph } from "../planner/graph";
import { mergePlans, type MergedPlan } from "../planner/merge";
import type { Profile } from "../rules/evaluate";
import type { FieldDef } from "../rules/types";
import { findConflicts, type Conflict } from "./conflicts";
import {
  explainSchemes,
  nextQuestions,
  type Question,
  type SchemeExplanation,
} from "./explainSchemes";
import { schemeDocuments } from "./schemeDocuments";

export interface RecommendOptions {
  /** Document types the family already holds. */
  owned?: string[];
  /** Also plan documents for schemes that may apply once more questions are answered. */
  includePossible?: boolean;
}

export interface Recommendation {
  state: string;
  eligible: SchemeExplanation[];
  possible: SchemeExplanation[];
  notEligible: SchemeExplanation[];
  /** Central schemes that a state version replaces for this state. */
  replaced: { central: string; by: string }[];
  conflicts: Conflict[];
  plan: MergedPlan;
  nextQuestions: Question[];
  warnings: string[];
  schemeNames: Record<string, string>;
}

/** Joins eligibility, explanations, the merged document plan, conflicts and warnings. */
export function recommend(
  schemes: readonly SchemeDef[],
  profile: Profile,
  stateCode: string,
  fields: ReadonlyMap<string, FieldDef>,
  graph: DocumentGraph,
  options: RecommendOptions = {},
): Recommendation {
  const explanations = explainSchemes(schemes, profile, stateCode, fields);
  const byId = new Map(schemes.map((s) => [s.id, s] as const));
  const nameOf = (id: string) => byId.get(id)?.name ?? id;

  const eligible = explanations.filter((e) => e.result === "pass");
  const possible = explanations.filter((e) => e.result === "unknown");
  const notEligible = explanations.filter((e) => e.result === "fail");

  const replacedBy = new Map<string, string>();
  for (const s of schemes) {
    if (s.level === "state" && s.state === stateCode && s.extends && byId.has(s.extends)) {
      replacedBy.set(s.extends, s.id);
    }
  }
  const replaced = [...replacedBy]
    .map(([central, by]) => ({ central, by }))
    .sort((a, b) => a.by.localeCompare(b.by));

  const planned = options.includePossible ? [...eligible, ...possible] : eligible;
  const plan = mergePlans(
    graph,
    planned.map((e) => {
      const scheme = byId.get(e.id);
      return { id: e.id, groups: scheme ? schemeDocuments(scheme, byId) : [] };
    }),
    options.owned ?? [],
  );
  const conflicts = findConflicts(
    schemes,
    planned.map((e) => e.id),
    replacedBy,
  );

  const warnings: string[] = [];
  for (const c of conflicts) {
    warnings.push(
      `${nameOf(c.schemes[0])} and ${nameOf(c.schemes[1])} cannot be combined. Choose one.`,
    );
  }
  const unverified = plan.steps.filter((s) => !s.verified);
  if (unverified.length > 0) {
    warnings.push(
      `Details are not yet verified for: ${unverified.map((s) => s.name).join(", ")}. Confirm at the issuing office.`,
    );
  }
  if (!options.includePossible && possible.length > 0) {
    const n = possible.length;
    warnings.push(
      `${n} more scheme${n === 1 ? "" : "s"} may apply once the remaining questions are answered; ` +
        "their documents are not in this plan.",
    );
  }

  return {
    state: stateCode,
    eligible,
    possible,
    notEligible,
    replaced,
    conflicts,
    plan,
    nextQuestions: nextQuestions(explanations, fields),
    warnings,
    schemeNames: Object.fromEntries(explanations.map((e) => [e.id, e.name])),
  };
}
