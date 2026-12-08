import { describe, expect, it } from "vitest";
import { DocumentGraph } from "./graph";
import { mergePlans } from "./merge";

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

const g = graph({ a: [], b: [["a"]], c: [["a"]], d: [] });

describe("mergePlans", () => {
  it("obtains a shared document once and records every scheme that needs it", () => {
    const plan = mergePlans(g, [
      { id: "s1", groups: [["b"]] },
      { id: "s2", groups: [["c"]] },
    ]);
    expect(plan.steps.map((s) => s.type)).toEqual(["a", "b", "c"]);
    expect(plan.steps[0].servedBy).toEqual(["s1", "s2"]);
    expect(plan.steps[1].servedBy).toEqual(["s1"]);
    expect(plan.byScheme).toEqual({ s1: ["a", "b"], s2: ["a", "c"] });
  });

  it("gives a scheme with nothing left to obtain an empty list", () => {
    const plan = mergePlans(
      g,
      [
        { id: "s1", groups: [["b"]] },
        { id: "s2", groups: [["a"]] },
      ],
      ["a"],
    );
    expect(plan.steps.map((s) => s.type)).toEqual(["b"]);
    expect(plan.byScheme).toEqual({ s1: ["b"], s2: [] });
    expect(plan.alreadyHave).toEqual([{ type: "a", name: "A" }]);
  });

  it("returns an empty plan for no schemes", () => {
    expect(mergePlans(g, [])).toEqual({ steps: [], alreadyHave: [], byScheme: {} });
  });

  it("keeps the wave and order of the underlying plan", () => {
    const plan = mergePlans(g, [{ id: "s1", groups: [["b"], ["d"]] }]);
    expect(plan.steps.map((s) => [s.order, s.wave, s.type])).toEqual([
      [1, 1, "a"],
      [2, 1, "d"],
      [3, 2, "b"],
    ]);
  });
});
