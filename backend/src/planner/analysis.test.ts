import { describe, expect, it } from "vitest";
import { closure, findCycle, unobtainable } from "./analysis";
import { DocumentGraph, GraphError } from "./graph";

/** Builds a graph from { type: prerequisites } for tests. */
const graph = (defs: Record<string, string[][]>) =>
  new DocumentGraph(
    "KA",
    new Map(
      Object.entries(defs).map(([type, prerequisites]) => [
        type,
        {
          type,
          name: type,
          issuer: "Office",
          verified: false,
          source: "central" as const,
          prerequisites,
        },
      ]),
    ),
  );

describe("findCycle", () => {
  it("returns null for an acyclic graph", () => {
    expect(findCycle(graph({ a: [], b: [["a"]], c: [["a", "b"]] }))).toBeNull();
  });

  it("finds a self-requirement", () => {
    expect(findCycle(graph({ a: [["a"]] }))).toEqual(["a", "a"]);
  });

  it("finds a longer cycle and reports only the loop", () => {
    expect(findCycle(graph({ a: [["b"]], b: [["c"]], c: [["b"]] }))).toEqual(["b", "c", "b"]);
  });

  it("finds a cycle that runs through an alternative", () => {
    expect(findCycle(graph({ a: [["b", "c"]], b: [["a"]], c: [] }))).toEqual(["a", "b", "a"]);
  });
});

describe("closure", () => {
  const g = graph({ a: [], b: [["a"]], c: [["b", "x"]], x: [], y: [] });

  it("includes the roots and everything reachable through any alternative", () => {
    expect(closure(g, ["c"])).toEqual(["a", "b", "c", "x"]);
  });

  it("merges several roots without repeats", () => {
    expect(closure(g, ["b", "y"])).toEqual(["a", "b", "y"]);
  });

  it("rejects an unknown root", () => {
    expect(() => closure(g, ["nope"])).toThrow(GraphError);
  });
});

describe("unobtainable", () => {
  it("is empty when every document can be reached", () => {
    expect(unobtainable(graph({ a: [], b: [["a"]], c: [["a", "b"], ["b"]] }))).toEqual([]);
  });

  it("flags a loop with no way out", () => {
    expect(unobtainable(graph({ a: [["b"]], b: [["a"]], c: [] }))).toEqual(["a", "b"]);
  });

  it("does not flag a loop that has an alternative way in", () => {
    expect(unobtainable(graph({ a: [["b", "c"]], b: [["a"]], c: [] }))).toEqual([]);
  });

  it("flags a document that requires something missing, and its dependants", () => {
    expect(unobtainable(graph({ a: [["missing"]], b: [["a"]], c: [] }))).toEqual(["a", "b"]);
  });
});
