import { beforeAll, describe, expect, it } from "vitest";
import { loadSchemes } from "../data/loadSchemes";
import type { SchemeDef } from "../data/schemeTypes";
import type { Profile, Tri } from "../rules/evaluate";
import { applicableSchemes, evaluateSchemes } from "./evaluateSchemes";

let schemes: SchemeDef[] = [];

beforeAll(async () => {
  schemes = (await loadSchemes()).map((s) => s.scheme);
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

const byId = (results: { id: string; result: Tri }[]) =>
  Object.fromEntries(results.map((r) => [r.id, r.result]));

describe("applicableSchemes", () => {
  it("uses a state overlay instead of its central parent", () => {
    const ka = applicableSchemes(schemes, "KA").map((s) => s.id);
    expect(ka).toContain("KA.ignoaps");
    expect(ka).not.toContain("central.ignoaps");
    expect(ka).toContain("central.pm_kisan");
  });

  it("keeps the central scheme where a state has no overlay", () => {
    const other = applicableSchemes(schemes, "XX").map((s) => s.id);
    expect(other).toContain("central.ignoaps");
    expect(other.some((id) => id.startsWith("KA."))).toBe(false);
  });
});

describe("evaluateSchemes", () => {
  it("gives the expected result for each scheme", () => {
    const results = byId(evaluateSchemes(schemes, lakshmi, "KA"));
    expect(results).toEqual({
      "central.pm_kisan": "fail",
      "central.pmjay_vay_vandana": "fail",
      "central.atal_pension_yojana": "fail",
      "central.pmay_g": "pass",
      "central.pmuy": "pass",
      "central.pmmvy": "unknown",
      "central.sukanya_samriddhi": "unknown",
      "central.pmjdy": "fail",
      "KA.ignoaps": "pass",
      "KA.gruha_lakshmi": "pass",
      "KA.gruha_jyothi": "pass",
      "KA.shakti": "pass",
    });
  });

  it("applies the state income ceiling on top of the central pension rule", () => {
    const wealthier = { ...lakshmi, annual_family_income: 150000 };
    expect(byId(evaluateSchemes(schemes, wealthier, "KA"))["KA.ignoaps"]).toBe("fail");
    expect(byId(evaluateSchemes(schemes, wealthier, "XX"))["central.ignoaps"]).toBe("pass");
  });

  it("never reports a failure for an empty profile", () => {
    const results = evaluateSchemes(schemes, {}, "KA");
    expect(results.length).toBe(12);
    expect(new Set(results.map((r) => r.result))).toEqual(new Set(["unknown"]));
  });
});
