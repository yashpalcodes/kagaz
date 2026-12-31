// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import i18n from "../i18n";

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

const STATES = [
  { code: "KA", name: "Karnataka", status: "partial", languages: ["kn", "en"], schemeCount: 2 },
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

const DOCS = [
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

interface PlanBody {
  owned?: string[];
  includePossible?: boolean;
}

let planFails = false;
let emptyPlan = false;
let withConflict = false;

function planResponse(body: PlanBody) {
  const owned = new Set(body.owned ?? []);
  const all = body.includePossible ? [...BASE_STEPS, BANK_STEP] : BASE_STEPS;

  const steps = emptyPlan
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
    conflicts: withConflict ? [{ schemes: ["central.bank", "central.pension"] }] : [],
    plan: {
      steps,
      alreadyHave: emptyPlan
        ? []
        : all.filter((s) => owned.has(s.type)).map((s) => ({ type: s.type, name: s.name })),
      byScheme: {},
    },
    schemeNames: { "central.pension": "Old Age Pension", "central.bank": "Bank Account Scheme" },
  };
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
const fetchMock = vi.fn();

beforeEach(async () => {
  planFails = false;
  emptyPlan = false;
  withConflict = false;
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const path = String(url).replace(/^\/api/, "");
    if (path === "/health") return ok({ status: "ok" });
    if (path === "/states") return ok({ states: STATES });
    if (path === "/profile-fields") return ok({ fields: FIELDS });
    if (path.startsWith("/schemes")) return ok({ state: "KA", schemes: INFOS });
    if (path.startsWith("/documents")) return ok({ state: "KA", documents: DOCS });
    if (path === "/eligibility") return ok(eligibilityResponse());
    if (path === "/plan") {
      if (planFails) throw new Error("offline");
      return ok(planResponse(JSON.parse(String(init?.body)) as PlanBody));
    }
    return { ok: false, status: 404, json: async () => ({ error: { message: "No such route" } }) };
  });
  vi.stubGlobal("fetch", fetchMock);
  await i18n.changeLanguage("en");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const heading = (name: string) => screen.findByRole("heading", { name });

async function openPlan() {
  render(<App />);
  click("Start");
  await heading("Which state do you live in?");
  fireEvent.click(await screen.findByRole("button", { name: /Karnataka/ }));
  await heading("Check your answers");
  click("See my schemes");
  await heading("Your schemes");
  click("See documents to collect");
  await heading("Documents to collect");
}

const planRequests = () =>
  fetchMock.mock.calls
    .filter((call) => String(call[0]).endsWith("/plan"))
    .map((call) => JSON.parse(String((call[1] as RequestInit).body)) as PlanBody);

describe("action plan", () => {
  it("shows the documents in groups with what each is for, who issues it and what to get first", async () => {
    await openPlan();

    await heading("Group 1: Start these now");
    await heading("Group 2: Then, when the earlier ones are ready");
    expect(screen.getByRole("heading", { name: "Aadhaar card" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Ration card" })).toBeTruthy();
    expect(screen.getByText("12-digit identity number")).toBeTruthy();

    const text = document.body.textContent ?? "";
    expect(text).toContain("Needed for: Old Age Pension");
    expect(text).toContain("Issued by: UIDAI");
    expect(text).toContain("Issued by: Food Department");
    expect(text).toContain("Get these first: Aadhaar card");
    expect(screen.getByText("Valid for 12 months")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Where to apply" }).getAttribute("href")).toBe(
      "https://ration.example/apply",
    );

    // Only the ration card has details that are not verified yet.
    expect(screen.getAllByText("Details not yet verified. Confirm at the office.")).toHaveLength(1);
    expect(screen.getByText("2 documents to collect")).toBeTruthy();
  });

  it("moves keyboard focus to the plan heading", async () => {
    await openPlan();
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Documents to collect" }),
    );
  });

  it("rebuilds the plan when a document is marked as already owned, and when it is unmarked", async () => {
    await openPlan();
    await heading("Group 2: Then, when the earlier ones are ready");

    fireEvent.click(screen.getByRole("checkbox", { name: "I already have this: Aadhaar card" }));
    await heading("Documents you already have");

    // Without the Aadhaar card, the ration card no longer waits for anything.
    await screen.findByText("1 document to collect");
    expect(
      screen.queryByRole("heading", { name: "Group 2: Then, when the earlier ones are ready" }),
    ).toBeNull();
    expect(document.body.textContent).not.toContain("Get these first");
    const owned = screen.getByRole("checkbox", {
      name: "I already have this: Aadhaar card",
    }) as HTMLInputElement;
    expect(owned.checked).toBe(true);
    expect(planRequests().at(-1)?.owned).toEqual(["aadhaar"]);

    fireEvent.click(owned);
    await heading("Group 2: Then, when the earlier ones are ready");
    expect(screen.queryByRole("heading", { name: "Documents you already have" })).toBeNull();
    expect(planRequests().at(-1)?.owned).toEqual([]);
  });

  it("can include the schemes that may apply", async () => {
    await openPlan();
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Also include documents for the schemes that may apply (1)",
      }),
    );

    await heading("Bank account passbook");
    expect(planRequests().at(-1)?.includePossible).toBe(true);
    expect(document.body.textContent).toContain("Needed for: Bank Account Scheme");
  });

  it("warns when two planned schemes cannot be combined", async () => {
    withConflict = true;
    await openPlan();
    expect((await screen.findAllByRole("alert"))[0].textContent).toBe(
      "Bank Account Scheme and Old Age Pension cannot be combined. Choose one.",
    );
  });

  it("says so when no document is needed", async () => {
    emptyPlan = true;
    await openPlan();
    expect(
      await screen.findByText("You do not need to collect any document for the schemes above."),
    ).toBeTruthy();
  });

  it("shows document names, descriptions and issuers in the chosen language", async () => {
    await openPlan();
    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));

    await heading("ಸಂಗ್ರಹಿಸಬೇಕಾದ ದಾಖಲೆಗಳು");
    expect(screen.getByRole("heading", { name: "ಆಧಾರ್ ಕಾರ್ಡ್" })).toBeTruthy();
    expect(screen.getByText("12 ಅಂಕಿಯ ಗುರುತಿನ ಸಂಖ್ಯೆ")).toBeTruthy();
    expect(document.body.textContent).toContain("ನೀಡುವವರು: ಯುಐಡಿಎಐ");
    expect(screen.getByRole("heading", { name: "ಗುಂಪು 1: ಇವುಗಳನ್ನು ಈಗಲೇ ಪ್ರಾರಂಭಿಸಿ" })).toBeTruthy();
    // The ration card has no Kannada text yet, so English is shown.
    expect(screen.getByRole("heading", { name: "Ration card" })).toBeTruthy();
    expect(document.body.textContent).toContain("ಮೊದಲು ಇವುಗಳನ್ನು ಪಡೆಯಿರಿ: ಆಧಾರ್ ಕಾರ್ಡ್");
  });

  it("goes back to the results", async () => {
    await openPlan();
    click("Back to results");
    await heading("Your schemes");
  });

  it("shows an error with a retry when the plan cannot be loaded, then continues", async () => {
    planFails = true;
    await openPlan();
    expect((await screen.findByRole("alert")).textContent).toContain("Could not reach the service");

    planFails = false;
    click("Try again");
    await heading("Group 1: Start these now");
  });
});
