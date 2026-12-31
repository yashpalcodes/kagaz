import { describe, expect, it } from "vitest";
import type { FieldDef, StateInfo } from "../api/types";
import { chooseState, initialFlow } from "../wizard/flow";
import { parseSession, restoreSession, toSaved, type SavedSession } from "./session";

const fields = new Map<string, FieldDef>(
  (
    [
      { id: "age", type: "number", label: "Age", min: 0, max: 120, integer: true },
      { id: "area_type", type: "enum", label: "Area", values: ["rural", "urban"] },
      { id: "has_bank_account", type: "boolean", label: "Bank account" },
    ] satisfies FieldDef[]
  ).map((f) => [f.id, f]),
);

const states: StateInfo[] = [
  { code: "KA", name: "Karnataka", status: "partial", languages: ["kn"], schemeCount: 12 },
];

const saved: SavedSession = {
  version: 1,
  stateCode: "KA",
  answers: { age: 66, has_bank_account: true },
  skipped: ["area_type"],
  history: ["age", "area_type", "has_bank_account"],
  owned: ["aadhaar"],
  collected: ["ration_card"],
  includePossible: true,
  view: "plan",
};

describe("parseSession", () => {
  it("accepts a well-formed session", () => {
    expect(parseSession(saved)).toEqual(saved);
    expect(parseSession(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["a list", []],
    ["another version", { ...saved, version: 2 }],
    ["a bad state code", { ...saved, stateCode: "karnataka" }],
    ["an answer that is an object", { ...saved, answers: { age: { nested: 1 } } }],
    ["a list that is not a list", { ...saved, skipped: "age" }],
    ["a list with a non-string", { ...saved, owned: ["aadhaar", 5] }],
    ["a very long list", { ...saved, history: Array.from({ length: 201 }, () => "a") }],
    ["a flag that is not a boolean", { ...saved, includePossible: "yes" }],
    ["an unknown view", { ...saved, view: "home" }],
  ])("rejects %s", (_name, raw) => {
    expect(parseSession(raw)).toBeNull();
  });
});

describe("restoreSession", () => {
  it("keeps a valid session as it was", () => {
    const restored = restoreSession(saved, fields, states);
    expect(restored?.flow).toEqual({
      ...initialFlow,
      stateCode: "KA",
      answers: saved.answers,
      skipped: ["area_type"],
      history: saved.history,
    });
    expect(restored).toMatchObject({
      owned: ["aadhaar"],
      collected: ["ration_card"],
      includePossible: true,
      view: "plan",
    });
  });

  it("drops what the app no longer knows or accepts", () => {
    const messy: SavedSession = {
      ...saved,
      answers: { age: 66, ghost: 1, area_type: "suburb", has_bank_account: true },
      skipped: ["age", "ghost", "area_type"],
      history: ["has_bank_account", "ghost", "age", "has_bank_account"],
      owned: ["aadhaar", "Bad-Type", "aadhaar"],
      collected: ["aadhaar", "ration_card"],
      view: "results",
    };
    const restored = restoreSession(messy, fields, states);

    expect(restored?.flow.answers).toEqual({ age: 66, has_bank_account: true });
    // age is answered, ghost is unknown, area_type is still skipped because its answer was invalid.
    expect(restored?.flow.skipped).toEqual(["area_type"]);
    expect(restored?.flow.history).toEqual(["has_bank_account", "age", "area_type"]);
    expect(restored?.owned).toEqual(["aadhaar"]);
    expect(restored?.collected).toEqual(["ration_card"]);
  });

  it("rejects values that break a question's limits", () => {
    const bad: SavedSession = {
      ...saved,
      answers: { age: 200, area_type: "rural", has_bank_account: "yes" as unknown as boolean },
      skipped: [],
      history: [],
    };
    expect(restoreSession(bad, fields, states)?.flow.answers).toEqual({ area_type: "rural" });
    expect(
      restoreSession({ ...saved, answers: { age: 12.5 } }, fields, states)?.flow.answers,
    ).toEqual({});
    expect(
      restoreSession({ ...saved, answers: { age: -1 } }, fields, states)?.flow.answers,
    ).toEqual({});
  });

  it("gives up when the state is no longer available", () => {
    expect(restoreSession({ ...saved, stateCode: "RJ" }, fields, states)).toBeNull();
  });
});

describe("toSaved", () => {
  it("returns nothing until a state is chosen", () => {
    expect(toSaved(initialFlow, [], [], false, "questions")).toBeNull();
  });

  it("copies the state so later changes do not alter what was saved", () => {
    const flow = {
      ...chooseState(initialFlow, "KA"),
      answers: { age: 66 },
      skipped: ["area_type"],
      history: ["age", "area_type"],
    };
    const owned = ["aadhaar"];
    const result = toSaved(flow, owned, ["ration_card"], true, "plan");
    owned.push("changed");
    expect(result).toEqual({
      version: 1,
      stateCode: "KA",
      answers: { age: 66 },
      skipped: ["area_type"],
      history: ["age", "area_type"],
      owned: ["aadhaar"],
      collected: ["ration_card"],
      includePossible: true,
      view: "plan",
    });
  });

  it("round-trips through parse and restore", () => {
    const restored = restoreSession(saved, fields, states);
    if (!restored) throw new Error("expected a restored session");
    const again = toSaved(
      restored.flow,
      restored.owned,
      restored.collected,
      restored.includePossible,
      restored.view,
    );
    expect(again).toEqual(saved);
    expect(parseSession(again)).toEqual(saved);
  });
});
