import { describe, expect, it } from "vitest";
import type { SchemeDef } from "../data/schemeTypes";
import { applicableSchemes, listReplacements, replacementMap } from "./evaluateSchemes";

const scheme = (id: string, over: Partial<SchemeDef> = {}): SchemeDef => {
  const prefix = id.split(".")[0];
  return {
    id,
    name: id,
    level: prefix === "central" ? "central" : "state",
    state: prefix === "central" ? undefined : prefix,
    category: "test",
    description: "d",
    source_url: "https://example.org",
    last_verified: "2026-01-01",
    ...over,
  };
};

const list = [
  scheme("central.a"),
  scheme("central.b"),
  scheme("KA.a", { extends: "central.a" }),
  scheme("RJ.b", { extends: "central.b" }),
  scheme("KA.z", { extends: "central.missing" }),
];

describe("replacementMap", () => {
  it("maps a central scheme to its overlay in that state only", () => {
    expect([...replacementMap(list, "KA")]).toEqual([["central.a", "KA.a"]]);
    expect([...replacementMap(list, "RJ")]).toEqual([["central.b", "RJ.b"]]);
    expect(replacementMap(list, "XX").size).toBe(0);
  });

  it("ignores an overlay whose parent does not exist", () => {
    expect(replacementMap(list, "KA").has("central.missing")).toBe(false);
  });
});

describe("listReplacements", () => {
  it("sorts by the state scheme id", () => {
    const map = new Map([
      ["central.b", "KA.b"],
      ["central.a", "KA.a"],
    ]);
    expect(listReplacements(map)).toEqual([
      { central: "central.a", by: "KA.a" },
      { central: "central.b", by: "KA.b" },
    ]);
  });
});

describe("applicableSchemes", () => {
  it("swaps the central scheme for its overlay and keeps the rest", () => {
    expect(
      applicableSchemes(list, "KA")
        .map((s) => s.id)
        .sort(),
    ).toEqual(["KA.a", "KA.z", "central.b"]);
    expect(
      applicableSchemes(list, "RJ")
        .map((s) => s.id)
        .sort(),
    ).toEqual(["RJ.b", "central.a"]);
  });
});
