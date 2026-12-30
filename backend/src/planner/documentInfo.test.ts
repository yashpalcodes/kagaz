import { describe, expect, it } from "vitest";
import type { DataPack } from "../data/types";
import { buildDocumentGraph } from "./build";
import { documentInfos } from "./documentInfo";

const pack: DataPack = {
  types: [
    { id: "a", name: "Doc A", description: "About A", text: { kn: { name: "ಎ" } } },
    { id: "b", name: "Doc B" },
  ],
  central: [
    {
      type: "a",
      issuer: "Office A",
      issuer_text: { kn: "ಕಚೇರಿ" },
      validity_months: 12,
      source_url: "https://example.org",
      last_verified: "2026-01-01",
    },
  ],
  states: [
    {
      dir: "KA",
      meta: { code: "KA", name: "Karnataka", status: "partial", languages: ["kn"] },
      variants: [
        { type: "b", issuer: "Office B", portal_url: "https://b.example", prerequisites: [["a"]] },
      ],
    },
  ],
};

describe("documentInfos", () => {
  it("describes every document of the state graph", () => {
    expect(documentInfos(buildDocumentGraph(pack, "KA"), pack)).toEqual([
      {
        type: "a",
        name: "Doc A",
        description: "About A",
        text: { kn: { name: "ಎ" } },
        issuer: "Office A",
        issuerText: { kn: "ಕಚೇರಿ" },
        portalUrl: null,
        validityMonths: 12,
        verified: true,
        source: "central",
      },
      {
        type: "b",
        name: "Doc B",
        description: null,
        text: {},
        issuer: "Office B",
        issuerText: {},
        portalUrl: "https://b.example",
        validityMonths: null,
        verified: false,
        source: "state",
      },
    ]);
  });
});
