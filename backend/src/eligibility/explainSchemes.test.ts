import { beforeAll, describe, expect, it } from "vitest";
import { loadSchemes } from "../data/loadSchemes";
import type { SchemeDef } from "../data/schemeTypes";
import { loadProfileFields } from "../rules/fields";
import type { Profile } from "../rules/evaluate";
import type { FieldDef } from "../rules/types";
import { explainSchemes, nextQuestions } from "./explainSchemes";

let schemes: SchemeDef[] = [];
let fields: Map<string, FieldDef> = new Map();

beforeAll(async () => {
  schemes = (await loadSchemes()).map((s) => s.scheme);
  fields = await loadProfileFields();
});

/** A 66-year-old woman in rural Karnataka from a BPL household. */
const lakshmi: Profile = {
  age: 66,
  gender: "female",
  social_category: "obc",
  area_type: "rural",
  annual_family_income: 60000,
  highest_earner_monthly_income: 5000,
  is_bpl_household: true,
  has_ration_card: true,
  is_head_of_family_on_ration_card: true,
  has_bank_account: true,
  has_lpg_connection: false,
  owns_agricultural_land: false,
  owns_pucca_house: false,
  pays_income_tax: false,
  family_pays_income_tax_or_gst: false,
  average_monthly_electricity_units: 90,
};

const find = (list: ReturnType<typeof explainSchemes>, id: string) => {
  const found = list.find((e) => e.id === id);
  if (!found) throw new Error(`No explanation for ${id}`);
  return found;
};

describe("explainSchemes", () => {
  it("explains a passing scheme with the conditions that were met", () => {
    const e = find(explainSchemes(schemes, lakshmi, "KA", fields), "KA.ignoaps");
    expect(e.result).toBe("pass");
    expect(e.because).toContain("Age is 66 years (needs at least 60 years)");
    expect(e.because).toContain("Annual family income is ₹60,000 (needs at most ₹1,20,000)");
  });

  it("explains a failing scheme with the conditions that were not met", () => {
    const list = explainSchemes(schemes, lakshmi, "KA", fields);
    expect(find(list, "central.pm_kisan").because).toEqual([
      "Owns agricultural land should be yes, but it is no",
    ]);
    expect(find(list, "central.pmjdy").because).toEqual([
      "Has a bank account should be no, but it is yes",
    ]);
  });

  it("lists the missing answers for an undecided scheme", () => {
    const e = find(explainSchemes(schemes, lakshmi, "KA", fields), "central.pmmvy");
    expect(e.result).toBe("unknown");
    expect(e.because).toEqual([]);
    expect(e.needs).toEqual([
      "is_pregnant_or_lactating",
      "is_first_living_child",
      "is_government_employee",
    ]);
  });

  it("asks nothing for a settled scheme", () => {
    const list = explainSchemes(schemes, lakshmi, "KA", fields);
    expect(find(list, "central.pm_kisan").needs).toEqual([]);
    expect(find(list, "KA.shakti").needs).toEqual([]);
  });
});

describe("nextQuestions", () => {
  it("ranks the fields that settle the most schemes first", () => {
    const questions = nextQuestions(explainSchemes(schemes, {}, "KA", fields), fields);
    expect(questions.slice(0, 3).map((q) => q.field)).toEqual(["age", "gender", "pays_income_tax"]);
    expect(questions[0].label).toBe("Age");
    expect(questions[0].schemeIds.length).toBe(5);
  });

  it("stops asking about schemes that are already settled", () => {
    const fieldsAsked = nextQuestions(
      explainSchemes(schemes, { gender: "male" }, "KA", fields),
      fields,
    ).map((q) => q.field);
    expect(fieldsAsked).toContain("age");
    expect(fieldsAsked).not.toContain("has_lpg_connection");
    expect(fieldsAsked).not.toContain("is_pregnant_or_lactating");
    expect(fieldsAsked).not.toContain("is_head_of_family_on_ration_card");
  });

  it("returns no questions once everything is settled", () => {
    const done = explainSchemes(schemes, lakshmi, "KA", fields).filter(
      (e) => e.result === "unknown",
    );
    const questions = nextQuestions(explainSchemes(schemes, lakshmi, "KA", fields), fields);
    expect(questions.map((q) => q.field).sort()).toEqual(
      [...new Set(done.flatMap((e) => e.needs))].sort(),
    );
  });
});
