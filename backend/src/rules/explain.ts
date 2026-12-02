import { evaluateRule, type Profile, type ProfileValue, type Tri } from "./evaluate";
import type { Condition, Op, Rule } from "./types";

/** One condition behind a result, with the profile value that was used. */
export interface Reason {
  field: string;
  op: Op;
  expected: Condition["value"];
  actual: ProfileValue;
}

export interface RuleExplanation {
  result: Tri;
  /** pass: the conditions that were met. fail: the conditions that were not met. unknown: none. */
  reasons: Reason[];
  /** Fields whose answer could still change an unknown result, in rule order, without repeats. */
  needs: string[];
}

const NEGATED: Record<Op, Op> = {
  eq: "neq",
  neq: "eq",
  lt: "gte",
  gte: "lt",
  lte: "gt",
  gt: "lte",
  in: "not_in",
  not_in: "in",
};

export function explainRule(rule: Rule, profile: Profile): RuleExplanation {
  const result = evaluateRule(rule, profile);
  if (result === "unknown") {
    return { result, reasons: [], needs: [...new Set(neededFields(rule, profile))] };
  }
  return { result, reasons: collect(rule, profile, result, false), needs: [] };
}

/** Conditions that explain why `rule` evaluates to `want`. Only call when it really does. */
function collect(rule: Rule, profile: Profile, want: "pass" | "fail", negated: boolean): Reason[] {
  if ("not" in rule) {
    return collect(rule.not, profile, want === "pass" ? "fail" : "pass", !negated);
  }
  if ("field" in rule) {
    const actual = profile[rule.field];
    if (actual === undefined || actual === null) return [];
    return [
      { field: rule.field, op: negated ? NEGATED[rule.op] : rule.op, expected: rule.value, actual },
    ];
  }
  const children = "all" in rule ? rule.all : rule.any;
  return children
    .filter((child) => evaluateRule(child, profile) === want)
    .flatMap((child) => collect(child, profile, want, negated));
}

/**
 * Fields that can still change an unknown result. A group that is already settled
 * (an "all" with a failure, an "any" with a pass) needs nothing more.
 */
function neededFields(rule: Rule, profile: Profile): string[] {
  if ("not" in rule) return neededFields(rule.not, profile);
  if ("field" in rule) return evaluateRule(rule, profile) === "unknown" ? [rule.field] : [];

  const children = "all" in rule ? rule.all : rule.any;
  const results = children.map((child) => evaluateRule(child, profile));
  const settled = "all" in rule ? results.includes("fail") : results.includes("pass");
  if (settled) return [];
  return children.flatMap((child, i) =>
    results[i] === "unknown" ? neededFields(child, profile) : [],
  );
}
