import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { lakshmi } from "./profiles";

describe("sample profiles", () => {
  it("keeps the shared test profile identical to backend/samples/lakshmi.json", async () => {
    const file = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../../samples/lakshmi.json",
    );
    expect(JSON.parse(await readFile(file, "utf8"))).toEqual(lakshmi);
  });
});
