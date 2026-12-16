import { describe, expect, it } from "vitest";
import { pickLanguage } from "./languages";
import en from "./locales/en.json";
import hi from "./locales/hi.json";
import kn from "./locales/kn.json";

describe("pickLanguage", () => {
  it("prefers a saved choice", () => {
    expect(pickLanguage("kn", ["hi-IN", "en"])).toBe("kn");
  });

  it("ignores a saved value that is not supported", () => {
    expect(pickLanguage("fr", ["hi-IN"])).toBe("hi");
  });

  it("uses the first supported browser language, ignoring the region", () => {
    expect(pickLanguage(null, ["ta-IN", "kn-IN", "en-US"])).toBe("kn");
    expect(pickLanguage(null, ["HI"])).toBe("hi");
  });

  it("falls back to English", () => {
    expect(pickLanguage(null, [])).toBe("en");
    expect(pickLanguage(null, ["fr-FR", "ta"])).toBe("en");
  });
});

/** Flattens nested messages to dotted keys, for comparing the language files. */
function keys(node: unknown, prefix = ""): string[] {
  if (typeof node !== "object" || node === null) return [prefix];
  return Object.entries(node).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

describe("translation files", () => {
  it("have exactly the same keys in every language", () => {
    const base = keys(en).sort();
    expect(keys(kn).sort()).toEqual(base);
    expect(keys(hi).sort()).toEqual(base);
  });

  it("have no empty messages", () => {
    for (const messages of [en, kn, hi]) {
      for (const key of keys(messages)) {
        const value = key
          .split(".")
          .reduce<unknown>((n, k) => (n as Record<string, unknown>)[k], messages);
        expect(String(value).trim(), key).not.toBe("");
      }
    }
  });
});
