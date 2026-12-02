import { describe, expect, it } from "vitest";
import { explainRule } from "./explain";
import type { Rule } from "./types";

const AGE: Rule = { field: "age", op: "gte", value: 60 };
const BPL: Rule = { field: "is_bpl_household", op: "eq", value: true };

describe("explainRule reasons", () => {
  it("lists the conditions that were met when a rule passes", () => {
    const e = explainRule({ all: [AGE, BPL] }, { age: 66, is_bpl_household: true });
    expect(e.result).toBe("pass");
    expect(e.reasons.map((r) => r.field)).toEqual(["age", "is_bpl_household"]);
    expect(e.needs).toEqual([]);
  });

  it("lists only the failing conditions when an all-rule fails", () => {
    const e = explainRule({ all: [AGE, BPL] }, { age: 50, is_bpl_household: true });
    expect(e.result).toBe("fail");
    expect(e.reasons).toEqual([{ field: "age", op: "gte", expected: 60, actual: 50 }]);
  });

  it("lists every option when an any-rule fails", () => {
    const rule: Rule = { any: [AGE, BPL] };
    const e = explainRule(rule, { age: 50, is_bpl_household: false });
    expect(e.result).toBe("fail");
    expect(e.reasons.map((r) => r.field)).toEqual(["age", "is_bpl_household"]);
  });

  it("lists only the option that passed for an any-rule", () => {
    const e = explainRule({ any: [AGE, BPL] }, { age: 70, is_bpl_household: false });
    expect(e.result).toBe("pass");
    expect(e.reasons.map((r) => r.field)).toEqual(["age"]);
  });

  it("flips the operator under not", () => {
    const failing = explainRule(
      { not: { field: "occupation", op: "eq", value: "salaried" } },
      { occupation: "salaried" },
    );
    expect(failing.result).toBe("fail");
    expect(failing.reasons).toEqual([
      { field: "occupation", op: "neq", expected: "salaried", actual: "salaried" },
    ]);

    const passing = explainRule({ not: AGE }, { age: 50 });
    expect(passing.result).toBe("pass");
    expect(passing.reasons).toEqual([{ field: "age", op: "lt", expected: 60, actual: 50 }]);
  });
});

describe("explainRule needs", () => {
  it("asks for every unanswered field in an undecided all-rule", () => {
    const e = explainRule({ all: [AGE, BPL] }, {});
    expect(e.result).toBe("unknown");
    expect(e.reasons).toEqual([]);
    expect(e.needs).toEqual(["age", "is_bpl_household"]);
  });

  it("asks for nothing once a failure settles an all-rule", () => {
    const e = explainRule({ all: [AGE, BPL] }, { age: 50 });
    expect(e.result).toBe("fail");
    expect(e.needs).toEqual([]);
  });

  it("asks for nothing once a pass settles an any-rule", () => {
    const e = explainRule({ any: [AGE, BPL] }, { age: 70 });
    expect(e.result).toBe("pass");
    expect(e.needs).toEqual([]);
  });

  it("asks only about unanswered options in an undecided any-rule", () => {
    const e = explainRule({ any: [AGE, BPL] }, { age: 50 });
    expect(e.result).toBe("unknown");
    expect(e.needs).toEqual(["is_bpl_household"]);
  });

  it("does not repeat a field", () => {
    const e = explainRule({ all: [AGE, { field: "age", op: "lte", value: 80 }] }, {});
    expect(e.needs).toEqual(["age"]);
  });

  it("looks through not", () => {
    const e = explainRule({ not: { all: [AGE, BPL] } }, { age: 70 });
    expect(e.result).toBe("unknown");
    expect(e.needs).toEqual(["is_bpl_household"]);
  });
});
