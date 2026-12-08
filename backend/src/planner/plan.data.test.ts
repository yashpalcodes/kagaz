import { beforeAll, describe, expect, it } from "vitest";
import { loadDataPack } from "../data/load";
import { loadSchemes } from "../data/loadSchemes";
import type { SchemeDef } from "../data/schemeTypes";
import { applicableSchemes } from "../eligibility/evaluateSchemes";
import { buildDocumentGraph } from "./build";
import type { DocumentGraph } from "./graph";
import { planDocuments } from "./plan";
import { renderPlan } from "./renderPlan";

let graph: DocumentGraph;
let schemes: SchemeDef[] = [];

beforeAll(async () => {
  graph = buildDocumentGraph(await loadDataPack(), "KA");
  schemes = (await loadSchemes()).map((s) => s.scheme);
});

const documentGroups = (list: SchemeDef[]): string[][] => {
  const byId = new Map(schemes.map((s) => [s.id, s] as const));
  return list.flatMap(
    (s) => s.documents ?? (s.extends ? byId.get(s.extends)?.documents : undefined) ?? [],
  );
};

describe("Karnataka document plans", () => {
  it("plans an income certificate from scratch", () => {
    expect(renderPlan(planDocuments(graph, [["income_certificate"]]))).toBe(
      [
        "1. Aadhaar card - Unique Identification Authority of India (UIDAI)",
        "2. Ration card - Department of Food, Civil Supplies and Consumer Affairs, Karnataka (after: Aadhaar card)",
        "3. Income certificate - Revenue Department (Tahsildar), Karnataka (after: Aadhaar card, Ration card)",
      ].join("\n"),
    );
  });

  it("shortens the plan when the family already has Aadhaar", () => {
    expect(renderPlan(planDocuments(graph, [["income_certificate"]], ["aadhaar"]))).toBe(
      [
        "Already have: Aadhaar card",
        "1. Ration card - Department of Food, Civil Supplies and Consumer Affairs, Karnataka",
        "2. Income certificate - Revenue Department (Tahsildar), Karnataka (after: Ration card)",
      ].join("\n"),
    );
  });

  it("needs nothing more when every prerequisite is held", () => {
    const plan = planDocuments(graph, [["income_certificate"]], ["aadhaar", "ration_card"]);
    expect(plan.steps.map((s) => s.type)).toEqual(["income_certificate"]);
  });

  it("plans the documents of Gruha Lakshmi", () => {
    const scheme = schemes.find((s) => s.id === "KA.gruha_lakshmi");
    const plan = planDocuments(graph, scheme?.documents ?? []);
    expect(plan.steps.map((s) => [s.type, s.wave])).toEqual([
      ["aadhaar", 1],
      ["bank_account", 2],
      ["ration_card", 2],
    ]);
  });

  it("plans every Karnataka scheme together, with each step after what it needs", () => {
    const groups = documentGroups(applicableSchemes(schemes, "KA"));
    const plan = planDocuments(graph, groups);
    const position = new Map(plan.steps.map((s) => [s.type, s.order] as const));

    for (const group of groups) {
      expect(
        group.some((type) => position.has(type)),
        group.join(" / "),
      ).toBe(true);
    }
    for (const step of plan.steps) {
      for (const before of step.waitsFor) {
        expect(position.get(before)).toBeLessThan(step.order);
      }
    }
    expect(plan.steps[0].wave).toBe(1);
    expect(new Set(plan.steps.map((s) => s.type)).size).toBe(plan.steps.length);
  });
});
