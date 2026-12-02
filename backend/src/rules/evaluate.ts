import type { Condition, Rule } from "./types";

/** Result of evaluating a rule: it holds, it does not hold, or the profile cannot tell yet. */
export type Tri = "pass" | "fail" | "unknown";

export type ProfileValue = string | number | boolean;

/** A family profile. A field that is missing, null or undefined counts as not answered. */
export type Profile = Readonly<Record<string, ProfileValue | null | undefined>>;

const toTri = (ok: boolean): Tri => (ok ? "pass" : "fail");

/**
 * Evaluates a validated rule against a profile.
 * - all: fail if any child fails, else unknown if any is unknown, else pass
 * - any: pass if any child passes, else unknown if any is unknown, else fail
 * - not: swaps pass and fail, unknown stays unknown
 */
export function evaluateRule(rule: Rule, profile: Profile): Tri {
  if ("all" in rule) {
    const results = rule.all.map((r) => evaluateRule(r, profile));
    if (results.includes("fail")) return "fail";
    return results.includes("unknown") ? "unknown" : "pass";
  }
  if ("any" in rule) {
    const results = rule.any.map((r) => evaluateRule(r, profile));
    if (results.includes("pass")) return "pass";
    return results.includes("unknown") ? "unknown" : "fail";
  }
  if ("not" in rule) {
    const inner = evaluateRule(rule.not, profile);
    if (inner === "unknown") return "unknown";
    return inner === "pass" ? "fail" : "pass";
  }
  if ("field" in rule) return evaluateCondition(rule, profile);
  throw new Error("Invalid rule node: expected all, any, not or a condition");
}

function evaluateCondition(c: Condition, profile: Profile): Tri {
  const actual = profile[c.field];
  if (actual === undefined || actual === null) return "unknown";
  if (typeof actual === "number" && !Number.isFinite(actual)) return "unknown";

  if (c.op === "in" || c.op === "not_in") {
    if (!Array.isArray(c.value)) throw new Error(`Operator "${c.op}" needs a list`);
    // A value of the wrong kind cannot be compared, so it is treated as not answered.
    if (typeof actual === "boolean" || !c.value.some((v) => typeof v === typeof actual)) {
      return "unknown";
    }
    const found = c.value.includes(actual);
    return toTri(c.op === "in" ? found : !found);
  }

  const expected = c.value;
  if (Array.isArray(expected)) throw new Error(`Operator "${c.op}" needs a single value`);
  if (typeof actual !== typeof expected) return "unknown";

  if (c.op === "eq") return toTri(actual === expected);
  if (c.op === "neq") return toTri(actual !== expected);

  if (typeof actual !== "number" || typeof expected !== "number") return "unknown";
  switch (c.op) {
    case "lt":
      return toTri(actual < expected);
    case "lte":
      return toTri(actual <= expected);
    case "gt":
      return toTri(actual > expected);
    case "gte":
      return toTri(actual >= expected);
    default:
      throw new Error("Unknown operator");
  }
}
