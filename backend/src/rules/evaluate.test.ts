import { describe, expect, it } from "vitest";
import { evaluateRule, type Profile, type Tri } from "./evaluate";
import type { Rule } from "./types";

describe("number conditions", () => {
  it.each([
    ["eq", 60, 60, "pass"],
    ["eq", 60, 61, "fail"],
    ["neq", 60, 61, "pass"],
    ["neq", 60, 60, "fail"],
    ["lt", 60, 59, "pass"],
    ["lt", 60, 60, "fail"],
    ["lte", 60, 60, "pass"],
    ["lte", 60, 61, "fail"],
    ["gt", 60, 61, "pass"],
    ["gt", 60, 60, "fail"],
    ["gte", 60, 60, "pass"],
    ["gte", 60, 59, "fail"],
  ] as const)("age %s %d with age %d is %s", (op, threshold, actual, expected) => {
    expect(evaluateRule({ field: "age", op, value: threshold }, { age: actual })).toBe(expected);
  });
});

describe("enum and boolean conditions", () => {
  it("compares enum values", () => {
    const rule: Rule = { field: "area_type", op: "eq", value: "rural" };
    expect(evaluateRule(rule, { area_type: "rural" })).toBe("pass");
    expect(evaluateRule(rule, { area_type: "urban" })).toBe("fail");
  });

  it("compares booleans", () => {
    const rule: Rule = { field: "has_bank_account", op: "eq", value: false };
    expect(evaluateRule(rule, { has_bank_account: false })).toBe("pass");
    expect(evaluateRule(rule, { has_bank_account: true })).toBe("fail");
  });

  it("handles in and not_in", () => {
    const inRule: Rule = { field: "social_category", op: "in", value: ["sc", "st"] };
    const notInRule: Rule = { field: "social_category", op: "not_in", value: ["sc", "st"] };
    expect(evaluateRule(inRule, { social_category: "st" })).toBe("pass");
    expect(evaluateRule(inRule, { social_category: "obc" })).toBe("fail");
    expect(evaluateRule(notInRule, { social_category: "obc" })).toBe("pass");
    expect(evaluateRule(notInRule, { social_category: "sc" })).toBe("fail");
  });
});

describe("unanswered and unusable values", () => {
  const rule: Rule = { field: "age", op: "gte", value: 60 };

  it("is unknown when the field is missing, null or undefined", () => {
    expect(evaluateRule(rule, {})).toBe("unknown");
    expect(evaluateRule(rule, { age: null })).toBe("unknown");
    expect(evaluateRule(rule, { age: undefined })).toBe("unknown");
  });

  it("does not treat zero or false as missing", () => {
    expect(evaluateRule({ field: "age", op: "lt", value: 5 }, { age: 0 })).toBe("pass");
    expect(
      evaluateRule(
        { field: "has_bank_account", op: "eq", value: false },
        { has_bank_account: false },
      ),
    ).toBe("pass");
  });

  it("is unknown when the value has the wrong kind or is not finite", () => {
    expect(evaluateRule(rule, { age: "sixty" })).toBe("unknown");
    expect(evaluateRule(rule, { age: Number.NaN })).toBe("unknown");
    expect(
      evaluateRule(
        { field: "has_bank_account", op: "eq", value: true },
        { has_bank_account: "yes" },
      ),
    ).toBe("unknown");
    expect(evaluateRule({ field: "age", op: "in", value: [60, 61] }, { age: true })).toBe(
      "unknown",
    );
  });
});

describe("groups use three-valued logic", () => {
  const profile: Profile = { t: true, f: false };
  const PASS: Rule = { field: "t", op: "eq", value: true };
  const FAIL: Rule = { field: "f", op: "eq", value: true };
  const UNK: Rule = { field: "missing", op: "eq", value: true };

  it.each<[string, Rule[], Tri]>([
    ["all of pass, pass", [PASS, PASS], "pass"],
    ["all of pass, fail", [PASS, FAIL], "fail"],
    ["all of pass, unknown", [PASS, UNK], "unknown"],
    ["all of fail, unknown", [FAIL, UNK], "fail"],
    ["all of unknown, unknown", [UNK, UNK], "unknown"],
  ])("%s", (_name, children, expected) => {
    expect(evaluateRule({ all: children }, profile)).toBe(expected);
  });

  it.each<[string, Rule[], Tri]>([
    ["any of fail, fail", [FAIL, FAIL], "fail"],
    ["any of fail, pass", [FAIL, PASS], "pass"],
    ["any of fail, unknown", [FAIL, UNK], "unknown"],
    ["any of pass, unknown", [PASS, UNK], "pass"],
    ["any of unknown, unknown", [UNK, UNK], "unknown"],
  ])("%s", (_name, children, expected) => {
    expect(evaluateRule({ any: children }, profile)).toBe(expected);
  });

  it("negates pass and fail and keeps unknown", () => {
    expect(evaluateRule({ not: PASS }, profile)).toBe("fail");
    expect(evaluateRule({ not: FAIL }, profile)).toBe("pass");
    expect(evaluateRule({ not: UNK }, profile)).toBe("unknown");
  });

  it("evaluates nested rules", () => {
    const rule: Rule = {
      all: [
        { field: "age", op: "gte", value: 18 },
        {
          any: [
            { field: "is_bpl_household", op: "eq", value: true },
            { field: "social_category", op: "in", value: ["sc", "st"] },
          ],
        },
      ],
    };
    expect(evaluateRule(rule, { age: 30, is_bpl_household: false, social_category: "sc" })).toBe(
      "pass",
    );
    expect(evaluateRule(rule, { age: 30, is_bpl_household: false, social_category: "obc" })).toBe(
      "fail",
    );
    expect(evaluateRule(rule, { age: 30 })).toBe("unknown");
    expect(evaluateRule(rule, { age: 12 })).toBe("fail");
  });

  it("rejects a malformed node", () => {
    expect(() => evaluateRule({} as unknown as Rule, {})).toThrow("Invalid rule node");
  });
});
