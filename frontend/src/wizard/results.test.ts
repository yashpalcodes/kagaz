import { describe, expect, it } from "vitest";
import type { FieldDef, SchemeInfo } from "../api/types";
import { reopenQuestions, answerQuestion, chooseState, initialFlow, skipQuestion } from "./flow";
import { describeRequirement, type Phrase } from "./reasons";
import { formatDate, schemeText } from "./schemeText";
import type { FormatContext } from "./text";

const ctx: FormatContext = {
  lang: "en",
  yes: "Yes",
  no: "No",
  unitName: (u) => (u === "years" ? "years" : undefined),
};
const phrase: Phrase = (op, value) =>
  ({
    eq: "",
    neq: "not ",
    lt: "below ",
    lte: "at most ",
    gt: "above ",
    gte: "at least ",
    in: "one of: ",
    not_in: "none of: ",
  })[op] + value;

const field = (extra: Partial<FieldDef>): FieldDef => ({
  id: "x",
  type: "number",
  label: "X",
  ...extra,
});

describe("describeRequirement", () => {
  it("describes number requirements with units and Indian grouping", () => {
    expect(describeRequirement("gte", 60, field({ unit: "years" }), ctx, phrase)).toBe(
      "at least 60 years",
    );
    expect(describeRequirement("lte", 120000, field({ unit: "INR" }), ctx, phrase)).toBe(
      "at most ₹1,20,000",
    );
  });

  it("describes booleans and enum choices with their labels", () => {
    expect(describeRequirement("eq", true, field({ type: "boolean" }), ctx, phrase)).toBe("Yes");
    const area = field({
      type: "enum",
      options: { rural: { en: "Village" }, urban: { en: "City" } },
    });
    expect(describeRequirement("neq", "rural", area, ctx, phrase)).toBe("not Village");
  });

  it("joins a list of choices", () => {
    const category = field({ type: "enum", options: { sc: { en: "SC" }, st: { en: "ST" } } });
    expect(describeRequirement("in", ["sc", "st"], category, ctx, phrase)).toBe("one of: SC, ST");
  });
});

describe("schemeText", () => {
  const info: SchemeInfo = {
    id: "central.a",
    level: "central",
    state: null,
    category: "test",
    name: "English name",
    benefit: "English benefit",
    nodalAgency: null,
    applyPortal: null,
    sourceUrl: "https://example.org",
    lastVerified: "2026-11-28",
    replaces: null,
    text: {
      en: { summary: "English summary", caveat: "English caveat" },
      kn: { name: "ಹೆಸರು", summary: "ಸಾರಾಂಶ" },
    },
  };

  it("uses the chosen language where it exists", () => {
    expect(schemeText(info, "x", "kn")).toEqual({
      name: "ಹೆಸರು",
      summary: "ಸಾರಾಂಶ",
      benefit: "English benefit",
      caveat: "English caveat",
    });
  });

  it("falls back to English, then to the name from the results", () => {
    expect(schemeText(info, "x", "hi")).toEqual({
      name: "English name",
      summary: "English summary",
      benefit: "English benefit",
      caveat: "English caveat",
    });
    expect(schemeText(undefined, "Name from results", "kn")).toEqual({
      name: "Name from results",
      summary: "",
      benefit: "",
      caveat: "",
    });
  });
});

describe("formatDate", () => {
  it("formats a date with the day and year in Latin digits", () => {
    expect(formatDate("2026-11-28", "en")).toMatch(/^28 Nov(ember)? 2026$/);
    expect(formatDate("2026-11-28", "kn")).toMatch(/28/);
    expect(formatDate("2026-11-28", "hi")).toMatch(/2026/);
  });

  it("returns the text unchanged when it is not a date", () => {
    expect(formatDate("soon", "en")).toBe("soon");
  });
});

describe("reopenQuestions", () => {
  it("makes only the named skipped questions pending again", () => {
    let flow = chooseState(initialFlow, "KA");
    flow = skipQuestion(flow, "age");
    flow = skipQuestion(flow, "gender");
    flow = answerQuestion(flow, "has_bank_account", true);

    const reopened = reopenQuestions(flow, ["age"]);
    expect(reopened.skipped).toEqual(["gender"]);
    expect(reopened.answers).toEqual({ has_bank_account: true });
    expect(reopened.forced).toBeNull();
  });
});
