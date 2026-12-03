import { describe, expect, it } from "vitest";
import type { DataPack, DocumentVariantDef } from "../data/types";
import { buildDocumentGraph } from "./build";
import { GraphError } from "./graph";

const v = (type: string, extra: Partial<DocumentVariantDef> = {}): DocumentVariantDef => ({
  type,
  issuer: "Office",
  ...extra,
});

const pack = (central: DocumentVariantDef[], state: DocumentVariantDef[]): DataPack => ({
  types: ["a", "b", "c"].map((id) => ({ id, name: `Doc ${id.toUpperCase()}` })),
  central,
  states: [
    {
      dir: "KA",
      meta: { code: "KA", name: "Karnataka", status: "partial", languages: ["en"] },
      variants: state,
    },
  ],
});

describe("buildDocumentGraph", () => {
  it("merges central and state variants, with the state variant winning", () => {
    const graph = buildDocumentGraph(
      pack(
        [v("a"), v("b", { prerequisites: [["a"]] })],
        [v("b", { prerequisites: [["c"]] }), v("c")],
      ),
      "KA",
    );
    expect(graph.types()).toEqual(["a", "b", "c"]);
    expect(graph.get("a").source).toBe("central");
    expect(graph.get("b").source).toBe("state");
    expect(graph.get("b").prerequisites).toEqual([["c"]]);
  });

  it("takes names from the document types and marks verification", () => {
    const graph = buildDocumentGraph(
      pack(
        [v("a", { source_url: "https://example.org", last_verified: "2026-01-01" }), v("b")],
        [],
      ),
      "KA",
    );
    expect(graph.get("a").name).toBe("Doc A");
    expect(graph.get("a").verified).toBe(true);
    expect(graph.get("b").verified).toBe(false);
  });

  it("does not share prerequisite arrays with the source data", () => {
    const source = v("b", { prerequisites: [["a"]] });
    const graph = buildDocumentGraph(pack([v("a"), source], []), "KA");
    graph.get("b").prerequisites[0].push("zzz");
    expect(source.prerequisites).toEqual([["a"]]);
  });

  it("rejects a state without a data pack", () => {
    expect(() => buildDocumentGraph(pack([v("a")], []), "XX")).toThrow(
      'No data pack for state "XX"',
    );
  });

  it("rejects a prerequisite that has no variant", () => {
    expect(() => buildDocumentGraph(pack([v("a", { prerequisites: [["b"]] })], []), "KA")).toThrow(
      'a requires "b", which has no variant for this state',
    );
  });

  it("rejects circular prerequisites", () => {
    const circular = pack(
      [v("a", { prerequisites: [["b"]] }), v("b", { prerequisites: [["a"]] })],
      [],
    );
    expect(() => buildDocumentGraph(circular, "KA")).toThrow("circular prerequisites a -> b -> a");
    expect(() => buildDocumentGraph(circular, "KA")).toThrow(GraphError);
  });
});
