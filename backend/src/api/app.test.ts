import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app";
import { loadContext } from "./context";

let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  app = createApp(await loadContext(), { corsOrigin: "http://localhost:5173" });
});

/** A 66-year-old woman in rural Karnataka from a BPL household. */
const lakshmi = {
  age: 66,
  gender: "female",
  social_category: "obc",
  area_type: "rural",
  annual_family_income: 60000,
  highest_earner_monthly_income: 5000,
  is_bpl_household: true,
  has_ration_card: true,
  is_head_of_family_on_ration_card: true,
  has_bank_account: true,
  has_lpg_connection: false,
  owns_agricultural_land: false,
  owns_pucca_house: false,
  pays_income_tax: false,
  family_pays_income_tax_or_gst: false,
  average_monthly_electricity_units: 90,
};

const post = (path: string, body: unknown) =>
  request(app)
    .post(path)
    .send(body as object);

describe("read endpoints", () => {
  it("reports health", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("lists the available states with their scheme counts", async () => {
    const res = await request(app).get("/states");
    expect(res.status).toBe(200);
    expect(res.body.states).toEqual([
      {
        code: "KA",
        name: "Karnataka",
        status: "partial",
        languages: ["kn", "en"],
        schemeCount: 12,
      },
    ]);
  });

  it("serves the profile field registry for the wizard", async () => {
    const res = await request(app).get("/profile-fields");
    expect(res.status).toBe(200);
    expect(res.body.fields.length).toBeGreaterThan(20);
    expect(res.body.fields[0]).toMatchObject({ id: "age", type: "number" });
  });
});

describe("headers", () => {
  it("disables caching, hides the framework and allows the configured origin", async () => {
    const res = await request(app).get("/health");
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
  });

  it("answers CORS preflight requests", async () => {
    const res = await request(app).options("/plan").set("Origin", "http://localhost:5173");
    expect(res.status).toBe(204);
    expect(res.headers["access-control-allow-methods"]).toContain("POST");
  });
});

describe("POST /eligibility", () => {
  it("returns grouped results with reasons", async () => {
    const res = await post("/eligibility", { state: "KA", profile: lakshmi });
    expect(res.status).toBe(200);
    expect(res.body.state).toBe("KA");
    expect(res.body.eligible.map((e: { id: string }) => e.id).sort()).toEqual([
      "KA.gruha_jyothi",
      "KA.gruha_lakshmi",
      "KA.ignoaps",
      "KA.shakti",
      "central.pmay_g",
      "central.pmuy",
    ]);
    expect(res.body.possible.map((e: { id: string }) => e.id).sort()).toEqual([
      "central.pmmvy",
      "central.sukanya_samriddhi",
    ]);
    expect(res.body.notEligible).toHaveLength(4);
    expect(res.body.replaced).toEqual([{ central: "central.ignoaps", by: "KA.ignoaps" }]);
    const kisan = res.body.notEligible.find((e: { id: string }) => e.id === "central.pm_kisan");
    expect(kisan.because).toEqual(["Owns agricultural land should be yes, but it is no"]);
  });

  it("treats an empty profile as unanswered, never as ineligible", async () => {
    const res = await post("/eligibility", { state: "KA", profile: {} });
    expect(res.status).toBe(200);
    expect(res.body.possible).toHaveLength(12);
    expect(res.body.eligible).toEqual([]);
    expect(res.body.notEligible).toEqual([]);
    expect(res.body.nextQuestions[0]).toMatchObject({ field: "age", label: "Age" });
  });

  it("accepts a lower-case state code", async () => {
    const res = await post("/eligibility", { state: "ka", profile: {} });
    expect(res.status).toBe(200);
    expect(res.body.state).toBe("KA");
  });
});

describe("POST /plan", () => {
  it("returns the merged, ordered document plan", async () => {
    const res = await post("/plan", { state: "KA", profile: lakshmi });
    expect(res.status).toBe(200);
    expect(
      res.body.plan.steps.map((s: { type: string; wave: number }) => [s.type, s.wave]),
    ).toEqual([
      ["aadhaar", 1],
      ["bank_account", 2],
      ["ration_card", 2],
      ["income_certificate", 3],
    ]);
    expect(res.body.conflicts).toEqual([]);
    expect(res.body.warnings.join("\n")).toContain("2 more schemes may apply");
  });

  it("removes documents the family already holds", async () => {
    const res = await post("/plan", { state: "KA", profile: lakshmi, owned: ["aadhaar"] });
    expect(res.status).toBe(200);
    expect(res.body.plan.steps.map((s: { type: string }) => s.type)).toEqual([
      "bank_account",
      "ration_card",
      "income_certificate",
    ]);
    expect(res.body.plan.alreadyHave).toEqual([{ type: "aadhaar", name: "Aadhaar card" }]);
  });

  it("can include schemes that may apply", async () => {
    const res = await post("/plan", { state: "KA", profile: lakshmi, includePossible: true });
    expect(res.status).toBe(200);
    expect(res.body.plan.steps.some((s: { type: string }) => s.type === "birth_certificate")).toBe(
      true,
    );
  });
});

describe("errors", () => {
  const code = (res: request.Response) => res.body.error.code;

  it("returns every problem with the field that caused it", async () => {
    const res = await post("/eligibility", {
      state: "KA",
      profile: { age: "sixty", area_type: "suburb", height: 170, annual_family_income: -5 },
    });
    expect(res.status).toBe(400);
    expect(code(res)).toBe("invalid_request");
    expect(res.body.error.details).toEqual([
      "profile.age: expected a number",
      "profile.area_type: must be one of: rural, urban",
      "profile.height: unknown field",
      "profile.annual_family_income: must be at least 0",
    ]);
  });

  it("rejects an unknown state and lists the available ones", async () => {
    const res = await post("/plan", { state: "ZZ", profile: {} });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(['state: unknown state "ZZ". Available: KA']);
  });

  it("rejects unknown owned documents", async () => {
    const res = await post("/plan", { state: "KA", profile: {}, owned: ["passport"] });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(['owned: unknown document "passport"']);
  });

  it("rejects malformed JSON", async () => {
    const res = await request(app)
      .post("/eligibility")
      .set("Content-Type", "application/json")
      .send("{bad");
    expect(res.status).toBe(400);
    expect(code(res)).toBe("invalid_json");
  });

  it("rejects a body that is not JSON", async () => {
    const res = await request(app).post("/eligibility").type("form").send("state=KA");
    expect(res.status).toBe(400);
    expect(code(res)).toBe("invalid_request");
  });

  it("rejects an oversized body", async () => {
    const res = await post("/eligibility", {
      state: "KA",
      profile: {},
      padding: "x".repeat(200_000),
    });
    expect(res.status).toBe(413);
    expect(code(res)).toBe("payload_too_large");
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const res = await request(app).get("/nope");
    expect(res.status).toBe(404);
    expect(code(res)).toBe("not_found");
  });
});
