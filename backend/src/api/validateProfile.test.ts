import { describe, expect, it } from "vitest";
import type { FieldDef } from "../rules/types";
import { validateProfile } from "./validateProfile";

const defs: FieldDef[] = [
  { id: "age", type: "number", label: "Age", min: 0, max: 120 },
  { id: "area_type", type: "enum", label: "Area", values: ["rural", "urban"] },
  { id: "has_bank_account", type: "boolean", label: "Bank account" },
];
const fields = new Map(defs.map((d) => [d.id, d]));

describe("validateProfile", () => {
  it("accepts a valid profile, including zero and false", () => {
    const out = validateProfile({ age: 0, area_type: "rural", has_bank_account: false }, fields);
    expect(out.errors).toEqual([]);
    expect(out.profile).toEqual({ age: 0, area_type: "rural", has_bank_account: false });
  });

  it("drops null answers", () => {
    const out = validateProfile({ age: null, has_bank_account: true }, fields);
    expect(out.errors).toEqual([]);
    expect(out.profile).toEqual({ has_bank_account: true });
  });

  it("accepts an empty profile", () => {
    expect(validateProfile({}, fields)).toEqual({ profile: {}, errors: [] });
  });

  it("rejects unknown fields", () => {
    const out = validateProfile({ height: 170, __proto__x: 1 }, fields);
    expect(out.errors).toContain("profile.height: unknown field");
    expect(out.profile).toEqual({});
  });

  it("rejects values of the wrong type", () => {
    const out = validateProfile({ age: "sixty", area_type: 5, has_bank_account: "yes" }, fields);
    expect(out.errors).toEqual([
      "profile.age: expected a number",
      "profile.area_type: must be one of: rural, urban",
      "profile.has_bank_account: expected true or false",
    ]);
  });

  it("enforces number ranges and finiteness", () => {
    expect(validateProfile({ age: -1 }, fields).errors).toEqual([
      "profile.age: must be at least 0",
    ]);
    expect(validateProfile({ age: 121 }, fields).errors).toEqual([
      "profile.age: must be at most 120",
    ]);
    expect(validateProfile({ age: Number.POSITIVE_INFINITY }, fields).errors).toEqual([
      "profile.age: expected a number",
    ]);
  });

  it("rejects a profile that is not an object", () => {
    for (const bad of [null, [], "x", 5, undefined]) {
      expect(validateProfile(bad, fields).errors).toEqual(["profile: must be an object"]);
    }
  });
});

describe("whole-number fields", () => {
  const whole = new Map<string, FieldDef>([
    ["age", { id: "age", type: "number", label: "Age", integer: true }],
    ["land", { id: "land", type: "number", label: "Land" }],
  ]);

  it("rejects a fraction when the field must be a whole number", () => {
    expect(validateProfile({ age: 12.5 }, whole).errors).toEqual([
      "profile.age: expected a whole number",
    ]);
    expect(validateProfile({ age: 12 }, whole).errors).toEqual([]);
  });

  it("allows a fraction on other number fields", () => {
    expect(validateProfile({ land: 2.5 }, whole).errors).toEqual([]);
  });
});
