import { describe, expect, it } from "vitest";
import type { DataPack, DocumentTypeDef, DocumentVariantDef } from "./types";
import { missingDocumentText, validateDocumentText } from "./validateDocumentText";

const pack = (
  types: DocumentTypeDef[],
  central: DocumentVariantDef[] = [],
  state: DocumentVariantDef[] = [],
): DataPack => ({
  types,
  central,
  states: [
    {
      dir: "KA",
      meta: { code: "KA", name: "Karnataka", status: "partial", languages: ["kn"] },
      variants: state,
    },
  ],
});

const run = (p: DataPack) => validateDocumentText(p).join("\n");

describe("validateDocumentText", () => {
  it("accepts text and issuer names in supported languages, or none", () => {
    const p = pack(
      [{ id: "a", name: "A", description: "d", text: { kn: { name: "ಎ", description: "ವಿ" } } }],
      [{ type: "a", issuer: "Office", issuer_text: { kn: "ಕಚೇರಿ", hi: "कार्यालय" } }],
    );
    expect(run(p)).toBe("");
    expect(run(pack([{ id: "a", name: "A" }], [{ type: "a", issuer: "Office" }]))).toBe("");
  });

  it("rejects unknown languages, English and unsupported keys", () => {
    const out = run(
      pack([
        {
          id: "a",
          name: "A",
          text: { fr: { name: "A" }, en: { name: "A" }, kn: { colour: "red", name: " " } } as never,
        },
      ]),
    );
    expect(out).toContain('unknown language "fr"');
    expect(out).toContain("English is not needed here");
    expect(out).toContain("text.kn.colour is not supported");
    expect(out).toContain("text.kn.name must not be empty");
  });

  it("checks issuer names in central and state variants", () => {
    const out = run(
      pack(
        [{ id: "a", name: "A" }],
        [{ type: "a", issuer: "Office", issuer_text: { kn: "" } }],
        [{ type: "a", issuer: "Office", issuer_text: { xx: "x" } }],
      ),
    );
    expect(out).toContain("central/a: issuer_text.kn must not be empty");
    expect(out).toContain('KA/a issuer_text.xx: unknown language "xx"');
  });

  it("rejects text that is not a map", () => {
    expect(run(pack([{ id: "a", name: "A", text: "x" as never }]))).toContain(
      "text must map language codes",
    );
    expect(run(pack([{ id: "a", name: "A", text: { kn: "x" } as never }]))).toContain(
      "text.kn must be a map",
    );
    expect(
      run(pack([{ id: "a", name: "A" }], [{ type: "a", issuer: "O", issuer_text: "x" as never }])),
    ).toContain("issuer_text must map language codes");
  });
});

describe("missingDocumentText", () => {
  it("lists the text each language still lacks", () => {
    const p = pack(
      [{ id: "a", name: "A", description: "d", text: { kn: { name: "ಎ" } } }],
      [{ type: "a", issuer: "Office", issuer_text: { kn: "ಕಚೇರಿ" } }],
    );
    expect(missingDocumentText(p)).toEqual({
      kn: ["a.description"],
      hi: ["a.name", "a.description", "central/a.issuer"],
    });
  });

  it("does not ask for a description that English does not have", () => {
    const p = pack([{ id: "a", name: "A", text: { kn: { name: "ಎ" }, hi: { name: "ए" } } }]);
    expect(missingDocumentText(p)).toEqual({ kn: [], hi: [] });
  });
});
