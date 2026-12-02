import { describe, expect, it } from "vitest";
import { describeCondition, describeReason, formatValue } from "./describe";
import type { FieldDef } from "./types";

const defs: FieldDef[] = [
  { id: "age", type: "number", label: "Age", unit: "years" },
  { id: "annual_family_income", type: "number", label: "Annual family income", unit: "INR" },
  {
    id: "social_category",
    type: "enum",
    label: "Social category",
    values: ["general", "obc", "sc", "st"],
  },
  { id: "pays_income_tax", type: "boolean", label: "Pays income tax" },
  { id: "occupation", type: "enum", label: "Occupation", values: ["salaried", "farmer"] },
];
const fields = new Map(defs.map((d) => [d.id, d]));

describe("formatValue", () => {
  it("formats rupees with Indian digit grouping", () => {
    expect(formatValue(120000, fields.get("annual_family_income"))).toBe("₹1,20,000");
  });

  it("adds units, yes/no and readable enum text", () => {
    expect(formatValue(60, fields.get("age"))).toBe("60 years");
    expect(formatValue(true)).toBe("yes");
    expect(formatValue("agricultural_labourer")).toBe("agricultural labourer");
  });
});

describe("describeCondition", () => {
  it("describes each operator", () => {
    expect(describeCondition("gte", 60, fields.get("age"))).toBe("at least 60 years");
    expect(describeCondition("lt", 60, fields.get("age"))).toBe("below 60 years");
    expect(describeCondition("neq", "salaried", fields.get("occupation"))).toBe("not salaried");
    expect(describeCondition("in", ["sc", "st"], fields.get("social_category"))).toBe(
      "one of sc, st",
    );
    expect(describeCondition("not_in", ["sc", "st"], fields.get("social_category"))).toBe(
      "none of sc, st",
    );
  });
});

describe("describeReason", () => {
  it("describes an unmet condition", () => {
    expect(
      describeReason({ field: "age", op: "gte", expected: 60, actual: 55 }, fields, "unmet"),
    ).toBe("Age should be at least 60 years, but it is 55 years");
    expect(
      describeReason(
        { field: "annual_family_income", op: "lte", expected: 120000, actual: 150000 },
        fields,
        "unmet",
      ),
    ).toBe("Annual family income should be at most ₹1,20,000, but it is ₹1,50,000");
  });

  it("describes a met condition", () => {
    expect(
      describeReason({ field: "age", op: "gte", expected: 60, actual: 66 }, fields, "met"),
    ).toBe("Age is 66 years (needs at least 60 years)");
  });

  it("falls back to the field id when the field is unknown", () => {
    expect(
      describeReason(
        { field: "mystery", op: "eq", expected: true, actual: false },
        fields,
        "unmet",
      ),
    ).toBe("mystery should be yes, but it is no");
  });

  it("reads naturally for a boolean field", () => {
    expect(
      describeReason(
        { field: "pays_income_tax", op: "eq", expected: false, actual: true },
        fields,
        "unmet",
      ),
    ).toBe("Pays income tax should be no, but it is yes");
  });
});
