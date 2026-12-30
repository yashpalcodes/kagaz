import { describe, expect, it } from "vitest";
import type { SchemeDef } from "../data/schemeTypes";
import { schemeInfos } from "./schemeInfo";

const scheme = (id: string, over: Partial<SchemeDef> = {}): SchemeDef => {
  const prefix = id.split(".")[0];
  return {
    id,
    name: id,
    level: prefix === "central" ? "central" : "state",
    state: prefix === "central" ? undefined : prefix,
    category: "test",
    description: "d",
    source_url: `https://example.org/${id}`,
    last_verified: "2026-01-01",
    ...over,
  };
};

describe("schemeInfos", () => {
  const list = [
    scheme("central.a", {
      benefit_summary: "Central benefit",
      nodal_agency: "Ministry",
      apply_portal: "https://apply.example",
    }),
    scheme("central.b", { text: { en: { summary: "B" } } }),
    scheme("KA.a", { extends: "central.a" }),
  ];

  it("lists the schemes that apply in the state, with the overlay instead of its parent", () => {
    expect(schemeInfos(list, "KA").map((s) => s.id)).toEqual(["central.b", "KA.a"]);
    expect(schemeInfos(list, "XX").map((s) => s.id)).toEqual(["central.a", "central.b"]);
  });

  it("lets an overlay inherit the benefit, agency and apply link of its parent", () => {
    const overlay = schemeInfos(list, "KA").find((s) => s.id === "KA.a");
    expect(overlay).toMatchObject({
      level: "state",
      state: "KA",
      replaces: "central.a",
      benefit: "Central benefit",
      nodalAgency: "Ministry",
      applyPortal: "https://apply.example",
      sourceUrl: "https://example.org/KA.a",
    });
  });

  it("keeps the text of a scheme and uses nulls for what is missing", () => {
    const b = schemeInfos(list, "KA").find((s) => s.id === "central.b");
    expect(b).toMatchObject({
      text: { en: { summary: "B" } },
      benefit: null,
      applyPortal: null,
      replaces: null,
      state: null,
    });
  });
});
