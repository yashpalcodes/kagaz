import { describe, expect, it } from "vitest";
import { DocumentGraph } from "./graph";
import { MAX_SEARCH_STEPS, PlanError, planDocuments } from "./plan";

/** Builds a graph from { type: prerequisites } for tests. */
const graph = (defs: Record<string, string[][]>) =>
  new DocumentGraph(
    "KA",
    new Map(
      Object.entries(defs).map(([type, prerequisites]) => [
        type,
        {
          type,
          name: type.toUpperCase(),
          issuer: "Office",
          verified: false,
          source: "central" as const,
          prerequisites,
        },
      ]),
    ),
  );

const types = (plan: ReturnType<typeof planDocuments>) => plan.steps.map((s) => s.type);

describe("ordering", () => {
  it("orders a chain from the document that can start now to the target", () => {
    const plan = planDocuments(graph({ a: [], b: [["a"]], c: [["b"]] }), [["c"]]);
    expect(types(plan)).toEqual(["a", "b", "c"]);
    expect(plan.steps.map((s) => s.wave)).toEqual([1, 2, 3]);
    expect(plan.steps.map((s) => s.order)).toEqual([1, 2, 3]);
    expect(plan.steps[2].waitsFor).toEqual(["b"]);
  });

  it("puts independent documents in the same wave", () => {
    const plan = planDocuments(graph({ a: [], b: [["a"]], c: [["a"]] }), [["b"], ["c"]]);
    expect(plan.steps.map((s) => [s.type, s.wave])).toEqual([
      ["a", 1],
      ["b", 2],
      ["c", 2],
    ]);
  });

  it("lists a shared prerequisite once", () => {
    const plan = planDocuments(graph({ a: [], b: [["a"]], c: [["a"]] }), [["b"], ["c"]]);
    expect(types(plan).filter((t) => t === "a")).toHaveLength(1);
  });

  it("returns an empty plan when nothing is required", () => {
    expect(planDocuments(graph({ a: [] }), [])).toEqual({ steps: [], alreadyHave: [] });
  });
});

describe("choosing alternatives", () => {
  it("picks the alternative listed first when costs are equal", () => {
    expect(types(planDocuments(graph({ a: [], b: [] }), [["a", "b"]]))).toEqual(["a"]);
  });

  it("picks the cheaper alternative", () => {
    const g = graph({ a: [["x"]], b: [], x: [] });
    expect(types(planDocuments(g, [["a", "b"]]))).toEqual(["b"]);
  });

  it("reuses a document needed elsewhere instead of adding a new one", () => {
    const g = graph({ a: [], b: [], c: [["a", "b"]], d: [["b"]] });
    const plan = planDocuments(g, [["c"], ["d"]]);
    expect(types(plan).sort()).toEqual(["b", "c", "d"]);
  });

  it("skips alternatives that do not exist in the graph", () => {
    expect(types(planDocuments(graph({ a: [] }), [["missing", "a"]]))).toEqual(["a"]);
  });

  it("fails when no alternative exists", () => {
    expect(() => planDocuments(graph({ a: [] }), [["missing"]])).toThrow(PlanError);
    expect(() => planDocuments(graph({ a: [] }), [["missing"]])).toThrow(
      "no way to obtain missing",
    );
  });
});

describe("documents the family already has", () => {
  it("removes an owned document and reports it", () => {
    const plan = planDocuments(graph({ a: [], b: [["a"]] }), [["b"]], ["a"]);
    expect(types(plan)).toEqual(["b"]);
    expect(plan.steps[0].waitsFor).toEqual([]);
    expect(plan.alreadyHave).toEqual([{ type: "a", name: "A" }]);
  });

  it("does not need the prerequisites of an owned document", () => {
    const plan = planDocuments(graph({ a: [], b: [["a"]], c: [["b"]] }), [["c"]], ["b"]);
    expect(types(plan)).toEqual(["c"]);
    expect(plan.alreadyHave.map((d) => d.type)).toEqual(["b"]);
  });

  it("prefers the alternative the family already holds", () => {
    const plan = planDocuments(graph({ a: [], b: [] }), [["a", "b"]], ["b"]);
    expect(plan.steps).toEqual([]);
    expect(plan.alreadyHave.map((d) => d.type)).toEqual(["b"]);
  });

  it("does not make a document wait for something the family can already provide", () => {
    const g = graph({ x: [], y: [], d: [["x", "y"]], e: [["y"]] });
    const plan = planDocuments(g, [["d"], ["e"]], ["x"]);
    const byType = Object.fromEntries(plan.steps.map((s) => [s.type, s]));
    expect(byType.d.waitsFor).toEqual([]);
    expect(byType.e.waitsFor).toEqual(["y"]);
  });

  it("ignores owned documents that are not in the graph", () => {
    const plan = planDocuments(graph({ a: [] }), [["a"]], ["passport"]);
    expect(types(plan)).toEqual(["a"]);
    expect(plan.alreadyHave).toEqual([]);
  });
});

describe("safety", () => {
  it("stops when the number of options explodes", () => {
    const defs: Record<string, string[][]> = {};
    const groups: string[][] = [];
    for (let i = 0; i < 20; i++) {
      defs[`a${i}`] = [];
      defs[`b${i}`] = [];
      groups.push([`a${i}`, `b${i}`]);
    }
    expect(() => planDocuments(graph(defs), groups)).toThrow(`more than ${MAX_SEARCH_STEPS}`);
  });

  it("reports circular prerequisites instead of looping", () => {
    expect(() => planDocuments(graph({ a: [["b"]], b: [["a"]] }), [["a"]])).toThrow("circular");
  });
});
