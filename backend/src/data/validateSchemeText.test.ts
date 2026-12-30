import { describe, expect, it } from "vitest";
import type { SchemeDef, SchemeText, ScopedScheme } from "./schemeTypes";
import { missingSchemeText, validateSchemeText } from "./validateSchemeText";

const item = (text: unknown, extra: Partial<SchemeDef> = {}): ScopedScheme => ({
  scope: "central",
  scheme: {
    id: "central.a",
    name: "A",
    level: "central",
    category: "test",
    description: "d",
    benefit_summary: "Benefit",
    source_url: "https://example.org",
    last_verified: "2026-01-01",
    text: text as Record<string, SchemeText>,
    ...extra,
  },
});

const run = (text: unknown) => validateSchemeText([item(text)]).join("\n");

describe("validateSchemeText", () => {
  it("accepts an English summary with optional caveat and other languages", () => {
    expect(run({ en: { summary: "S", caveat: "C" }, kn: { name: "N", summary: "S" } })).toBe("");
  });

  it("requires text with an English summary", () => {
    expect(run(undefined)).toContain("text is required");
    expect(run({})).toContain("text.en.summary is required");
    expect(run({ kn: { name: "N" } })).toContain("text.en.summary is required");
    expect(run({ en: { summary: " " } })).toContain("text.en.summary must not be empty");
  });

  it("rejects unknown languages and keys, and English name or benefit", () => {
    const out = run({
      en: { summary: "S", name: "N" },
      fr: { name: "N" },
      kn: { colour: "red", name: "" },
    });
    expect(out).toContain('text has unknown language "fr"');
    expect(out).toContain(
      "text.en.name is not supported (the English name and benefit come from the scheme itself)",
    );
    expect(out).toContain("text.kn.colour is not supported");
    expect(out).toContain("text.kn.name must not be empty");
  });

  it("rejects entries that are not maps", () => {
    expect(run({ en: { summary: "S" }, kn: "text" })).toContain("text.kn must be a map");
  });
});

describe("missingSchemeText", () => {
  it("lists what each language still lacks", () => {
    const result = missingSchemeText([
      item({ en: { summary: "S", caveat: "C" }, kn: { name: "N", summary: "S" } }),
    ]);
    expect(result).toEqual({
      kn: ["central.a.benefit", "central.a.caveat"],
      hi: ["central.a.name", "central.a.summary", "central.a.benefit", "central.a.caveat"],
    });
  });

  it("asks for a benefit and caveat only when there is one in English", () => {
    const bare = item({ en: { summary: "S" } }, { benefit_summary: undefined });
    expect(missingSchemeText([bare]).kn).toEqual(["central.a.name", "central.a.summary"]);
  });

  it("takes the benefit of the parent scheme for an overlay", () => {
    const parent = item({ en: { summary: "S" } });
    const overlay: ScopedScheme = {
      scope: "KA",
      scheme: {
        ...item({ en: { summary: "S" } }).scheme,
        id: "KA.a",
        level: "state",
        state: "KA",
        extends: "central.a",
        benefit_summary: undefined,
      },
    };
    expect(missingSchemeText([parent, overlay]).kn).toContain("KA.a.benefit");
  });
});
