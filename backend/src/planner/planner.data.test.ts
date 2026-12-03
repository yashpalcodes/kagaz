import { beforeAll, describe, expect, it } from "vitest";
import { applicableSchemes } from "../eligibility/evaluateSchemes";
import { loadDataPack } from "../data/load";
import { loadSchemes } from "../data/loadSchemes";
import type { SchemeDef } from "../data/schemeTypes";
import { closure, unobtainable } from "./analysis";
import { buildDocumentGraph } from "./build";
import { GraphError, type DocumentGraph } from "./graph";
import { renderTree } from "./tree";

let graph: DocumentGraph;
let schemes: SchemeDef[] = [];

beforeAll(async () => {
  graph = buildDocumentGraph(await loadDataPack(), "KA");
  schemes = (await loadSchemes()).map((s) => s.scheme);
});

describe("Karnataka document graph", () => {
  it("uses central variants for shared documents and state variants for state ones", () => {
    expect(graph.get("aadhaar").source).toBe("central");
    expect(graph.get("income_certificate").source).toBe("state");
    expect(graph.get("income_certificate").prerequisites).toEqual([
      ["aadhaar"],
      ["ration_card", "residence_certificate"],
    ]);
  });

  it("has no document that can never be obtained", () => {
    expect(unobtainable(graph)).toEqual([]);
  });

  it("finds everything an income certificate may depend on", () => {
    expect(closure(graph, ["income_certificate"])).toEqual([
      "aadhaar",
      "income_certificate",
      "ration_card",
      "residence_certificate",
    ]);
  });

  it("can supply every document group of every applicable scheme", () => {
    const byId = new Map(schemes.map((s) => [s.id, s] as const));
    for (const scheme of applicableSchemes(schemes, "KA")) {
      const groups =
        scheme.documents ?? (scheme.extends ? byId.get(scheme.extends)?.documents : []) ?? [];
      for (const group of groups) {
        expect(
          group.some((type) => graph.has(type)),
          `${scheme.id}: ${group.join(" / ")}`,
        ).toBe(true);
      }
    }
  });

  it("renders the income certificate tree", () => {
    expect(renderTree(graph, "income_certificate")).toBe(
      [
        "Income certificate",
        "  needs Aadhaar card",
        "  needs one of:",
        "    - Ration card",
        "      needs Aadhaar card",
        "    - Residence certificate",
        "      needs one of:",
        "        - Aadhaar card",
        "        - Ration card",
        "          needs Aadhaar card",
      ].join("\n"),
    );
  });

  it("rejects an unknown document", () => {
    expect(() => renderTree(graph, "passport")).toThrow(GraphError);
  });
});
