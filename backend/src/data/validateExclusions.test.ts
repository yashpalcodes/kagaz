import { describe, expect, it } from "vitest";
import type { FieldDef } from "../rules/types";
import type { SchemeDef, ScopedScheme } from "./schemeTypes";
import { validateSchemeData } from "./validateSchemeData";

const fields = new Map<string, FieldDef>([["age", { id: "age", type: "number", label: "Age" }]]);
const typeIds = new Set(["aadhaar"]);

const item = (id: string, over: Partial<SchemeDef> = {}): ScopedScheme => {
  const scope = id.split(".")[0];
  return {
    scope,
    scheme: {
      id,
      name: id,
      level: scope === "central" ? "central" : "state",
      state: scope === "central" ? undefined : scope,
      category: "test",
      description: "d",
      source_url: "https://example.org",
      last_verified: "2026-01-01",
      rule: { field: "age", op: "gte", value: 18 },
      documents: [["aadhaar"]],
      ...over,
    },
  };
};

const run = (items: ScopedScheme[]) => validateSchemeData(items, typeIds, fields).join("\n");

describe("scheme exclusions", () => {
  it("accepts exclusions between known schemes in scope", () => {
    const items = [
      item("central.a", { excludes: ["central.b"] }),
      item("central.b"),
      item("KA.c", { excludes: ["central.a", "KA.d"] }),
      item("KA.d"),
    ];
    expect(run(items)).toBe("");
  });

  it("rejects unknown ids, self exclusion and repeats", () => {
    const out = run([
      item("central.a", { excludes: ["central.nope", "central.a", "central.b", "central.b"] }),
      item("central.b"),
    ]);
    expect(out).toContain('excludes unknown scheme "central.nope"');
    expect(out).toContain("cannot exclude itself");
    expect(out).toContain("lists the same scheme twice");
  });

  it("rejects a state scheme outside the scope of the excluding scheme", () => {
    const fromCentral = run([item("central.a", { excludes: ["KA.c"] }), item("KA.c")]);
    expect(fromCentral).toContain("outside this scheme's scope");
    const fromOtherState = run([item("RJ.a", { excludes: ["KA.c"] }), item("KA.c")]);
    expect(fromOtherState).toContain("outside this scheme's scope");
  });

  it("rejects a value that is not a list", () => {
    const bad = item("central.a", { excludes: "central.b" as unknown as string[] });
    expect(run([bad, item("central.b")])).toContain("excludes must be a list");
  });
});
