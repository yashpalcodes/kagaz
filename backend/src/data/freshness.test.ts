import { describe, expect, it } from "vitest";
import { checkFreshness } from "./freshness";
import type { SchemeDef, ScopedScheme } from "./schemeTypes";

const item = (id: string, lastVerified: string): ScopedScheme => ({
  scope: "central",
  scheme: {
    id,
    name: id,
    level: "central",
    category: "test",
    description: "d",
    source_url: "https://example.org",
    last_verified: lastVerified,
  } satisfies SchemeDef,
});

describe("checkFreshness", () => {
  const today = new Date("2026-12-01T00:00:00Z");

  it("computes age in days and sorts oldest first", () => {
    const out = checkFreshness(
      [item("central.new", "2026-11-21"), item("central.old", "2026-01-01")],
      today,
    );
    expect(out.map((e) => e.id)).toEqual(["central.old", "central.new"]);
    expect(out[1].ageDays).toBe(10);
  });

  it("flags only schemes older than the limit", () => {
    const out = checkFreshness(
      [item("central.a", "2026-06-04"), item("central.b", "2026-06-02")],
      today,
      180,
    );
    const flags = Object.fromEntries(out.map((e) => [e.id, e.stale]));
    expect(flags).toEqual({ "central.a": false, "central.b": true });
  });
});
