import { describe, expect, it } from "vitest";
import type { DataPack } from "./types";
import { validateDataPack } from "./validate";

const pack = (names: unknown): DataPack => ({
  types: [],
  central: [],
  states: [
    {
      dir: "KA",
      meta: {
        code: "KA",
        name: "Karnataka",
        status: "partial",
        languages: ["kn"],
        names: names as Record<string, string>,
      },
      variants: [],
    },
  ],
});

describe("state names", () => {
  it("accepts names in supported languages, or none", () => {
    expect(validateDataPack(pack({ kn: "ಕರ್ನಾಟಕ", hi: "कर्नाटक" }))).toEqual([]);
    expect(validateDataPack(pack(undefined))).toEqual([]);
  });

  it("rejects an unknown language and empty names", () => {
    const out = validateDataPack(pack({ fr: "Karnataka", kn: " " })).join("\n");
    expect(out).toContain('names has unknown language "fr"');
    expect(out).toContain("names.kn must not be empty");
  });

  it("rejects names that are not a map", () => {
    expect(validateDataPack(pack(["x"])).join()).toContain(
      "names must map language codes to names",
    );
    expect(validateDataPack(pack("Karnataka")).join()).toContain(
      "names must map language codes to names",
    );
  });
});
