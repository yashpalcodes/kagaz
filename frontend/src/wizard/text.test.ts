import { describe, expect, it } from "vitest";
import type { FieldDef } from "../api/types";
import { parseNumber } from "./number";
import { formatAnswer, localized, type FormatContext } from "./text";

describe("parseNumber", () => {
  const age = { min: 0, max: 120, integer: true };

  it("reads numbers, with or without commas", () => {
    expect(parseNumber("66", age)).toEqual({ ok: true, value: 66 });
    expect(parseNumber(" 1,20,000 ", {})).toEqual({ ok: true, value: 120000 });
    expect(parseNumber("2.5", {})).toEqual({ ok: true, value: 2.5 });
    expect(parseNumber("0", age)).toEqual({ ok: true, value: 0 });
  });

  it("explains what is wrong", () => {
    expect(parseNumber("", age)).toEqual({ ok: false, error: "required" });
    expect(parseNumber("   ", age)).toEqual({ ok: false, error: "required" });
    expect(parseNumber("abc", age)).toEqual({ ok: false, error: "number" });
    expect(parseNumber("12 years", age)).toEqual({ ok: false, error: "number" });
    expect(parseNumber("12.5", age)).toEqual({ ok: false, error: "whole" });
    expect(parseNumber("-1", age)).toEqual({ ok: false, error: "min" });
    expect(parseNumber("121", age)).toEqual({ ok: false, error: "max" });
  });
});

describe("localized", () => {
  it("prefers the language, then English, then the fallback", () => {
    expect(localized({ en: "Age?", kn: "ವಯಸ್ಸು?" }, "kn")).toBe("ವಯಸ್ಸು?");
    expect(localized({ en: "Age?" }, "hi")).toBe("Age?");
    expect(localized({ en: "Age?", hi: "" }, "hi")).toBe("Age?");
    expect(localized(undefined, "kn", "Age")).toBe("Age");
  });
});

describe("formatAnswer", () => {
  const ctx: FormatContext = {
    lang: "kn",
    yes: "ಹೌದು",
    no: "ಇಲ್ಲ",
    unitName: (u) => (u === "years" ? "ವರ್ಷ" : undefined),
  };
  const field = (extra: Partial<FieldDef>): FieldDef => ({
    id: "x",
    type: "number",
    label: "X",
    ...extra,
  });

  it("formats booleans and enum options", () => {
    expect(formatAnswer(field({ type: "boolean" }), true, ctx)).toBe("ಹೌದು");
    expect(formatAnswer(field({ type: "boolean" }), false, ctx)).toBe("ಇಲ್ಲ");
    const area = field({ type: "enum", options: { rural: { en: "Village", kn: "ಹಳ್ಳಿ" } } });
    expect(formatAnswer(area, "rural", ctx)).toBe("ಹಳ್ಳಿ");
    expect(formatAnswer(area, "other", ctx)).toBe("other");
  });

  it("formats numbers with units and Indian grouping", () => {
    expect(formatAnswer(field({ unit: "INR" }), 120000, ctx)).toBe("₹1,20,000");
    expect(formatAnswer(field({ unit: "%" }), 40, ctx)).toBe("40%");
    expect(formatAnswer(field({ unit: "years" }), 66, ctx)).toBe("66 ವರ್ಷ");
    expect(formatAnswer(field({ unit: "acres" }), 2.5, ctx)).toBe("2.5 acres");
    expect(formatAnswer(field({}), 7, ctx)).toBe("7");
  });
});
