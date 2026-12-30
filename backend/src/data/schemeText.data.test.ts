import { describe, expect, it } from "vitest";
import { loadAndValidate } from "./loadAll";
import { missingSchemeText, validateSchemeText } from "./validateSchemeText";

describe("scheme text in data/", () => {
  it("is valid for every scheme", async () => {
    const { schemes } = await loadAndValidate();
    expect(validateSchemeText(schemes)).toEqual([]);
  });

  it("is fully translated into Kannada and Hindi", async () => {
    const { schemes } = await loadAndValidate();
    expect(missingSchemeText(schemes)).toEqual({ kn: [], hi: [] });
  });
});
