import { beforeAll, describe, expect, it } from "vitest";
import { loadDataPack } from "../data/load";
import { loadSchemes } from "../data/loadSchemes";
import type { SchemeDef } from "../data/schemeTypes";
import { buildDocumentGraph } from "../planner/build";
import { DocumentGraph } from "../planner/graph";
import type { Profile } from "../rules/evaluate";
import { loadProfileFields } from "../rules/fields";
import type { FieldDef } from "../rules/types";
import { findConflicts } from "./conflicts";
import { recommend } from "./recommend";
import { renderRecommendation } from "./renderRecommendation";

describe("findConflicts", () => {
  const s = (id: string, excludes?: string[]) => ({ id, excludes }) as SchemeDef;

  it("treats an exclusion as symmetric and reports a pair once", () => {
    const list = [s("central.a", ["central.b"]), s("central.b", ["central.a"])];
    expect(findConflicts(list, ["central.a", "central.b"])).toEqual([
      { schemes: ["central.a", "central.b"] },
    ]);
    expect(
      findConflicts([s("central.a", ["central.b"]), s("central.b")], ["central.b", "central.a"]),
    ).toEqual([{ schemes: ["central.a", "central.b"] }]);
  });

  it("ignores schemes that are not in scope", () => {
    expect(findConflicts([s("central.a", ["central.b"]), s("central.b")], ["central.a"])).toEqual(
      [],
    );
  });

  it("redirects an exclusion to the state version that replaced the central scheme", () => {
    const list = [s("central.y", ["central.x"]), s("central.x"), s("KA.x")];
    const replaced = new Map([["central.x", "KA.x"]]);
    expect(findConflicts(list, ["central.y", "KA.x"], replaced)).toEqual([
      { schemes: ["KA.x", "central.y"] },
    ]);
  });
});

describe("recommend with small fixtures", () => {
  const fields = new Map<string, FieldDef>([["age", { id: "age", type: "number", label: "Age" }]]);
  const graph = new DocumentGraph(
    "KA",
    new Map([
      [
        "aadhaar",
        {
          type: "aadhaar",
          name: "Aadhaar card",
          issuer: "UIDAI",
          verified: false,
          source: "central" as const,
          prerequisites: [],
        },
      ],
    ]),
  );
  const scheme = (id: string, over: Partial<SchemeDef> = {}): SchemeDef => ({
    id,
    name: `Scheme ${id}`,
    level: id.startsWith("central.") ? "central" : "state",
    state: id.startsWith("KA.") ? "KA" : undefined,
    category: "test",
    description: "d",
    source_url: "https://example.org",
    last_verified: "2026-01-01",
    rule: { field: "age", op: "gte", value: 18 },
    documents: [["aadhaar"]],
    ...over,
  });

  it("reports a conflict between two eligible schemes and warns about it", () => {
    const list = [scheme("central.a"), scheme("central.b", { excludes: ["central.a"] })];
    const rec = recommend(list, { age: 30 }, "KA", fields, graph);
    expect(rec.conflicts).toEqual([{ schemes: ["central.a", "central.b"] }]);
    expect(rec.warnings.join("\n")).toContain(
      "Scheme central.a and Scheme central.b cannot be combined",
    );
  });

  it("reports no conflict when only one of the two is eligible", () => {
    const list = [
      scheme("central.a"),
      scheme("central.b", {
        excludes: ["central.a"],
        rule: { field: "age", op: "gte", value: 60 },
      }),
    ];
    expect(recommend(list, { age: 30 }, "KA", fields, graph).conflicts).toEqual([]);
  });

  it("applies an exclusion to the overlay that replaces the central scheme", () => {
    const list = [
      scheme("central.x"),
      scheme("KA.x", { extends: "central.x", rule: undefined }),
      scheme("central.y", { excludes: ["central.x"] }),
    ];
    const rec = recommend(list, { age: 30 }, "KA", fields, graph);
    expect(rec.replaced).toEqual([{ central: "central.x", by: "KA.x" }]);
    expect(rec.conflicts).toEqual([{ schemes: ["KA.x", "central.y"] }]);
  });
});

describe("recommend on the real data", () => {
  let schemes: SchemeDef[] = [];
  let fields: Map<string, FieldDef> = new Map();
  let graph: DocumentGraph;

  beforeAll(async () => {
    schemes = (await loadSchemes()).map((x) => x.scheme);
    fields = await loadProfileFields();
    graph = buildDocumentGraph(await loadDataPack(), "KA");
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

  it("groups schemes by result and lists the replaced central scheme", () => {
    const rec = recommend(schemes, lakshmi, "KA", fields, graph);
    expect(rec.eligible.map((e) => e.id).sort()).toEqual([
      "KA.gruha_jyothi",
      "KA.gruha_lakshmi",
      "KA.ignoaps",
      "KA.shakti",
      "central.pmay_g",
      "central.pmuy",
    ]);
    expect(rec.possible.map((e) => e.id).sort()).toEqual([
      "central.pmmvy",
      "central.sukanya_samriddhi",
    ]);
    expect(rec.notEligible).toHaveLength(4);
    expect(rec.replaced).toEqual([{ central: "central.ignoaps", by: "KA.ignoaps" }]);
    expect(rec.conflicts).toEqual([]);
  });

  it("plans one merged, ordered document list for all eligible schemes", () => {
    const rec = recommend(schemes, lakshmi, "KA", fields, graph);
    expect(rec.plan.steps.map((s) => [s.type, s.wave])).toEqual([
      ["aadhaar", 1],
      ["bank_account", 2],
      ["ration_card", 2],
      ["income_certificate", 3],
    ]);
    const byType = Object.fromEntries(rec.plan.steps.map((s) => [s.type, s.servedBy]));
    expect(byType.income_certificate).toEqual(["KA.ignoaps"]);
    expect(byType.aadhaar).toHaveLength(6);
    expect(byType.ration_card).toEqual(["KA.gruha_lakshmi", "KA.ignoaps", "central.pmuy"]);
  });

  it("drops documents the family already holds", () => {
    const rec = recommend(schemes, lakshmi, "KA", fields, graph, { owned: ["aadhaar"] });
    expect(rec.plan.steps.map((s) => [s.type, s.wave])).toEqual([
      ["bank_account", 1],
      ["ration_card", 1],
      ["income_certificate", 2],
    ]);
    expect(rec.plan.alreadyHave).toEqual([{ type: "aadhaar", name: "Aadhaar card" }]);
  });

  it("can include the schemes that may apply", () => {
    const base = recommend(schemes, lakshmi, "KA", fields, graph);
    const wide = recommend(schemes, lakshmi, "KA", fields, graph, { includePossible: true });
    expect(base.plan.steps.some((s) => s.type === "birth_certificate")).toBe(false);
    expect(wide.plan.steps.some((s) => s.type === "birth_certificate")).toBe(true);
    expect(wide.warnings.join("\n")).not.toContain("more schemes may apply");
  });

  it("explains what is missing and what to ask next", () => {
    const rec = recommend(schemes, lakshmi, "KA", fields, graph);
    expect(rec.warnings.join("\n")).toContain(
      "2 more schemes may apply once the remaining questions are answered",
    );
    expect(rec.warnings.join("\n")).toContain("not yet verified");
    expect(rec.nextQuestions.map((q) => q.field)).toContain("has_girl_child_under_10");
  });

  it("renders a readable summary", () => {
    const text = renderRecommendation(recommend(schemes, lakshmi, "KA", fields, graph));
    expect(text).toContain("Qualifies for (6):");
    expect(text).toContain("central.ignoaps -> KA.ignoaps");
    expect(text).toContain("1. Aadhaar card [wave 1]");
    expect(text).toContain("Notes:");
  });
});
