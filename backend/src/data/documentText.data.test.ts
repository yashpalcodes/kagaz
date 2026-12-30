import { describe, expect, it } from "vitest";
import { loadAndValidate } from "./loadAll";
import { missingDocumentText, validateDocumentText } from "./validateDocumentText";

describe("document text in data/", () => {
  it("is valid", async () => {
    const { pack } = await loadAndValidate();
    expect(validateDocumentText(pack)).toEqual([]);
  });

  it("is fully translated into Kannada and Hindi", async () => {
    const { pack } = await loadAndValidate();
    expect(missingDocumentText(pack)).toEqual({ kn: [], hi: [] });
  });
});
