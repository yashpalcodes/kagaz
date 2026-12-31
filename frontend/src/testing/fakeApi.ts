import { vi, type Mock } from "vitest";

const FIELDS = [
  {
    id: "age",
    type: "number",
    label: "Age",
    unit: "years",
    integer: true,
    question: { en: "How old are you?" },
  },
];

export const STATES = [
  {
    code: "KA",
    name: "Karnataka",
    names: { kn: "ಕರ್ನಾಟಕ" },
    status: "partial",
    languages: ["kn", "en"],
    schemeCount: 2,
  },
];

const scheme = (id: string, name: string) => ({
  id,
  level: "central",
  state: null,
  category: "test",
  name,
  benefit: null,
  nodalAgency: null,
  applyPortal: null,
  sourceUrl: "https://source.example/" + id,
  lastVerified: "2026-11-28",
  replaces: null,
  text: { en: { summary: name + " summary" } },
});

const INFOS = [
  scheme("central.pension", "Old Age Pension"),
  scheme("central.bank", "Bank Account Scheme"),
];

export const DOCS = [
  {
    type: "aadhaar",
    name: "Aadhaar card",
    description: "12-digit identity number",
    text: { kn: { name: "ಆಧಾರ್ ಕಾರ್ಡ್", description: "12 ಅಂಕಿಯ ಗುರುತಿನ ಸಂಖ್ಯೆ" } },
    issuer: "UIDAI",
    issuerText: { kn: "ಯುಐಡಿಎಐ" },
    portalUrl: null,
    validityMonths: null,
    verified: true,
    source: "central",
  },
  {
    type: "ration_card",
    name: "Ration card",
    description: null,
    text: {},
    issuer: "Food Department",
    issuerText: {},
    portalUrl: "https://ration.example/apply",
    validityMonths: 12,
    verified: false,
    source: "state",
  },
  {
    type: "bank_account",
    name: "Bank account passbook",
    description: null,
    text: {},
    issuer: "Any bank",
    issuerText: {},
    portalUrl: null,
    validityMonths: null,
    verified: true,
    source: "central",
  },
];

interface FakeStep {
  type: string;
  name: string;
  issuer: string;
  portalUrl?: string;
  validityMonths?: number;
  verified: boolean;
  source: "central" | "state";
  waitsFor: string[];
  servedBy: string[];
}

const BASE_STEPS: FakeStep[] = [
  {
    type: "aadhaar",
    name: "Aadhaar card",
    issuer: "UIDAI",
    verified: true,
    source: "central",
    waitsFor: [],
    servedBy: ["central.pension"],
  },
  {
    type: "ration_card",
    name: "Ration card",
    issuer: "Food Department",
    portalUrl: "https://ration.example/apply",
    validityMonths: 12,
    verified: false,
    source: "state",
    waitsFor: ["aadhaar"],
    servedBy: ["central.pension"],
  },
];

const BANK_STEP: FakeStep = {
  type: "bank_account",
  name: "Bank account passbook",
  issuer: "Any bank",
  verified: true,
  source: "central",
  waitsFor: [],
  servedBy: ["central.bank"],
};

export interface PlanBody {
  owned?: string[];
  includePossible?: boolean;
}

export interface EligibilityBody {
  state: string;
  profile: Record<string, unknown>;
}

export interface FakeApi {
  fetch: Mock;
  controls: { planFails: boolean; emptyPlan: boolean; withConflict: boolean };
  planRequests: () => PlanBody[];
  eligibilityRequests: () => EligibilityBody[];
}

function eligibilityResponse() {
  return {
    state: "KA",
    eligible: [
      {
        id: "central.pension",
        name: "Old Age Pension",
        level: "central",
        result: "pass",
        because: [],
        reasons: [{ field: "age", op: "gte", expected: 60, actual: 66 }],
        needs: [],
      },
    ],
    possible: [
      {
        id: "central.bank",
        name: "Bank Account Scheme",
        level: "central",
        result: "unknown",
        because: [],
        reasons: [],
        needs: ["age"],
      },
    ],
    notEligible: [],
    // Nothing is left to ask, so the wizard goes straight to the review.
    nextQuestions: [],
  };
}

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

/** Replaces fetch with a fake server that follows the same contract as the real API. */
export function installFakeApi(): FakeApi {
  const controls = { planFails: false, emptyPlan: false, withConflict: false };

  function planResponse(body: PlanBody) {
    const owned = new Set(body.owned ?? []);
    const all = body.includePossible ? [...BASE_STEPS, BANK_STEP] : BASE_STEPS;

    const steps = controls.emptyPlan
      ? []
      : all
          .filter((s) => !owned.has(s.type))
          .map((s) => ({ ...s, waitsFor: s.waitsFor.filter((w) => !owned.has(w)) }))
          .map((s) => ({ ...s, wave: s.waitsFor.length > 0 ? 2 : 1 }))
          .sort((a, b) => a.wave - b.wave || a.type.localeCompare(b.type))
          .map((s, i) => ({ ...s, order: i + 1 }));

    return {
      ...eligibilityResponse(),
      replaced: [],
      conflicts: controls.withConflict ? [{ schemes: ["central.bank", "central.pension"] }] : [],
      plan: {
        steps,
        alreadyHave: controls.emptyPlan
          ? []
          : all.filter((s) => owned.has(s.type)).map((s) => ({ type: s.type, name: s.name })),
        byScheme: {},
      },
      schemeNames: { "central.pension": "Old Age Pension", "central.bank": "Bank Account Scheme" },
    };
  }

  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const path = String(url).replace(/^\/api/, "");
    if (path === "/health") return ok({ status: "ok" });
    if (path === "/states") return ok({ states: STATES });
    if (path === "/profile-fields") return ok({ fields: FIELDS });
    if (path.startsWith("/schemes")) return ok({ state: "KA", schemes: INFOS });
    if (path.startsWith("/documents")) return ok({ state: "KA", documents: DOCS });
    if (path === "/eligibility") return ok(eligibilityResponse());
    if (path === "/plan") {
      if (controls.planFails) throw new Error("offline");
      return ok(planResponse(JSON.parse(String(init?.body)) as PlanBody));
    }
    return { ok: false, status: 404, json: async () => ({ error: { message: "No such route" } }) };
  });
  vi.stubGlobal("fetch", fetchMock);

  const requests = <T>(suffix: string) =>
    fetchMock.mock.calls
      .filter((call) => String(call[0]).endsWith(suffix))
      .map((call) => JSON.parse(String((call[1] as RequestInit).body)) as T);

  return {
    fetch: fetchMock,
    controls,
    planRequests: () => requests<PlanBody>("/plan"),
    eligibilityRequests: () => requests<EligibilityBody>("/eligibility"),
  };
}
