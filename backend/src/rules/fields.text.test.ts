import { describe, expect, it } from "vitest";
import { loadProfileFields, missingTranslations, validateProfileFields } from "./fields";
import type { FieldDef } from "./types";

const enumField: FieldDef = {
  id: "area_type",
  type: "enum",
  label: "Area",
  values: ["rural", "urban"],
  question: { en: "Village or city?", kn: "ಹಳ್ಳಿ?" },
  options: { rural: { en: "Village" }, urban: { en: "City" } },
};

const check = (...fields: FieldDef[]) => validateProfileFields(fields);

describe("validateProfileFields", () => {
  it("accepts a field with question, hint and options", () => {
    expect(
      check(enumField, {
        id: "age",
        type: "number",
        label: "Age",
        integer: true,
        question: { en: "Age?" },
        hint: { en: "In years" },
      }),
    ).toEqual([]);
  });

  it("requires English question text", () => {
    expect(check({ id: "a", type: "boolean", label: "A" }).join()).toContain(
      "a.question: text is required",
    );
    expect(check({ id: "a", type: "boolean", label: "A", question: { kn: "x" } }).join()).toContain(
      '"en" text is required',
    );
  });

  it("rejects unknown languages and empty text", () => {
    const out = check({
      id: "a",
      type: "boolean",
      label: "A",
      question: { en: "Q?", fr: "Q ?", hi: " " },
    }).join("\n");
    expect(out).toContain('unknown language "fr"');
    expect(out).toContain("a.question.hi: text must not be empty");
  });

  it("requires a label for every enum value and rejects extra ones", () => {
    const missing = { ...enumField, options: { rural: { en: "Village" } } };
    expect(check(missing).join()).toContain("area_type.options.urban: text is required");
    const extra = { ...enumField, options: { ...enumField.options, suburb: { en: "Suburb" } } };
    expect(check(extra).join()).toContain(
      "area_type.options.suburb: not one of the field's values",
    );
  });

  it("rejects options on a non-enum field and misplaced integer flags", () => {
    expect(
      check({
        id: "a",
        type: "boolean",
        label: "A",
        question: { en: "Q?" },
        options: { x: { en: "x" } },
      }).join(),
    ).toContain("options only apply to enum fields");
    expect(
      check({ id: "a", type: "boolean", label: "A", question: { en: "Q?" }, integer: true }).join(),
    ).toContain("only applies to number fields");
  });

  it("validates hint text", () => {
    expect(
      check({
        id: "a",
        type: "boolean",
        label: "A",
        question: { en: "Q?" },
        hint: { kn: "x" },
      }).join(),
    ).toContain('a.hint: "en" text is required');
  });
});

describe("missingTranslations", () => {
  it("lists text that exists in English but not in another language", () => {
    const f: FieldDef = {
      id: "a",
      type: "enum",
      label: "A",
      values: ["x", "y"],
      question: { en: "Q?", kn: "ಪ್ರ?" },
      hint: { en: "Hint" },
      options: { x: { en: "X", kn: "ಎಕ್ಸ್", hi: "एक्स" }, y: { en: "Y" } },
    };
    expect(missingTranslations([f])).toEqual({
      kn: ["a.hint", "a.options.y"],
      hi: ["a.question", "a.hint", "a.options.y"],
    });
  });
});

describe("data/profile_fields.json", () => {
  it("has valid, fully translated question text", async () => {
    const fields = await loadProfileFields();
    expect(validateProfileFields(fields.values())).toEqual([]);
    expect(missingTranslations(fields.values())).toEqual({ kn: [], hi: [] });
  });

  it("flags whole-number fields in the data", async () => {
    const fields = await loadProfileFields();
    expect(fields.get("age")?.integer).toBe(true);
    expect(fields.get("land_holding_acres")?.integer).toBeUndefined();
  });
});
