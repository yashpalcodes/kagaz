import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadSchemes } from "./loadSchemes";

let dir = "";

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "kagaz-"));
  await mkdir(path.join(dir, "states"), { recursive: true });
  await mkdir(path.join(dir, "central", "schemes"), { recursive: true });
  await mkdir(path.join(dir, "central", "scheme_text"), { recursive: true });
  await writeFile(
    path.join(dir, "central", "schemes", "a.yaml"),
    "schemes:\n  - id: central.a\n    name: A\n",
  );
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("loadSchemes text", () => {
  it("attaches the text of a scheme", async () => {
    await writeFile(
      path.join(dir, "central", "scheme_text", "t.yaml"),
      'text:\n  central.a:\n    en:\n      summary: "Hello"\n    kn:\n      name: "ಎ"\n',
    );
    const [item] = await loadSchemes(dir);
    expect(item.scheme.text).toEqual({ en: { summary: "Hello" }, kn: { name: "ಎ" } });
  });

  it("rejects text for a scheme that does not exist", async () => {
    await writeFile(
      path.join(dir, "central", "scheme_text", "t.yaml"),
      'text:\n  central.ghost:\n    en:\n      summary: "x"\n',
    );
    await expect(loadSchemes(dir)).rejects.toThrow('"central.ghost" in central: no such scheme');
  });
});
