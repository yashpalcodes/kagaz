import { beforeAll, describe, expect, it } from "vitest";
import { loadContext, type AppContext } from "./context";
import { ApiError } from "./errors";
import { parseEligibility, parsePlan } from "./request";

let ctx: AppContext;

beforeAll(async () => {
  ctx = await loadContext();
});

const catchApi = (fn: () => unknown): ApiError => {
  try {
    fn();
  } catch (err) {
    if (err instanceof ApiError) return err;
    throw err;
  }
  throw new Error("expected an ApiError");
};

describe("parseEligibility", () => {
  it("accepts a valid request and normalises the state code", () => {
    const out = parseEligibility({ state: " ka ", profile: { age: 66 } }, ctx);
    expect(out).toEqual({ state: "KA", profile: { age: 66 } });
  });

  it("collects every problem in one response", () => {
    const err = catchApi(() =>
      parseEligibility({ state: "ZZ", profile: { height: 1 }, extra: 1 }, ctx),
    );
    expect(err.status).toBe(400);
    expect(err.code).toBe("invalid_request");
    expect(err.details?.join("\n")).toContain("extra: unknown property");
    expect(err.details?.join("\n")).toContain('state: unknown state "ZZ". Available: KA');
    expect(err.details?.join("\n")).toContain("profile.height: unknown field");
  });

  it("requires state and profile", () => {
    const err = catchApi(() => parseEligibility({}, ctx));
    expect(err.details).toHaveLength(2);
  });

  it("rejects bodies that are not objects", () => {
    for (const body of [undefined, null, [], "x", 5]) {
      expect(catchApi(() => parseEligibility(body, ctx)).code).toBe("invalid_request");
    }
  });
});

describe("parsePlan", () => {
  it("defaults owned to none and includePossible to false", () => {
    const out = parsePlan({ state: "KA", profile: {} }, ctx);
    expect(out.owned).toEqual([]);
    expect(out.includePossible).toBe(false);
    expect(out.graph.stateCode).toBe("KA");
  });

  it("removes repeated owned documents", () => {
    const out = parsePlan({ state: "KA", profile: {}, owned: ["aadhaar", "aadhaar"] }, ctx);
    expect(out.owned).toEqual(["aadhaar"]);
  });

  it("rejects unknown owned documents and wrong types", () => {
    expect(
      catchApi(() => parsePlan({ state: "KA", profile: {}, owned: ["passport"] }, ctx)).details,
    ).toEqual(['owned: unknown document "passport"']);
    expect(
      catchApi(() => parsePlan({ state: "KA", profile: {}, owned: "aadhaar" }, ctx)).details,
    ).toEqual(["owned: must be a list of document types"]);
    expect(
      catchApi(() => parsePlan({ state: "KA", profile: {}, includePossible: "yes" }, ctx)).details,
    ).toEqual(["includePossible: must be true or false"]);
  });

  it("limits the number of owned documents", () => {
    const many = Array.from({ length: 51 }, (_, i) => `doc${i}`);
    expect(
      catchApi(() => parsePlan({ state: "KA", profile: {}, owned: many }, ctx)).details,
    ).toEqual(["owned: at most 50 documents"]);
  });
});
