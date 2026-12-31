import { describe, expect, it } from "vitest";
import type { DocumentInfo } from "../api/types";
import { documentText } from "./documentText";
import { groupByWave, toggleItem } from "./planView";

describe("groupByWave", () => {
  it("groups steps by wave in ascending order and keeps their order", () => {
    const steps = [
      { order: 1, wave: 1, type: "a" },
      { order: 2, wave: 1, type: "b" },
      { order: 3, wave: 2, type: "c" },
      { order: 4, wave: 3, type: "d" },
    ];
    expect(groupByWave(steps).map((g) => [g.wave, g.steps.map((s) => s.type)])).toEqual([
      [1, ["a", "b"]],
      [2, ["c"]],
      [3, ["d"]],
    ]);
  });

  it("returns no groups for no steps", () => {
    expect(groupByWave([])).toEqual([]);
  });
});

describe("toggleItem", () => {
  it("adds a missing item and removes a present one without changing the original", () => {
    const list = ["a"];
    expect(toggleItem(list, "b")).toEqual(["a", "b"]);
    expect(toggleItem(list, "a")).toEqual([]);
    expect(list).toEqual(["a"]);
  });
});

describe("documentText", () => {
  const info: DocumentInfo = {
    type: "aadhaar",
    name: "Aadhaar card",
    description: "12-digit identity number",
    text: { kn: { name: "ಆಧಾರ್ ಕಾರ್ಡ್", description: "ಗುರುತಿನ ಸಂಖ್ಯೆ" } },
    issuer: "UIDAI",
    issuerText: { kn: "ಯುಐಡಿಎಐ" },
    portalUrl: null,
    validityMonths: null,
    verified: true,
    source: "central",
  };

  it("uses the chosen language where it exists", () => {
    expect(documentText(info, "x", "y", "kn")).toEqual({
      name: "ಆಧಾರ್ ಕಾರ್ಡ್",
      description: "ಗುರುತಿನ ಸಂಖ್ಯೆ",
      issuer: "ಯುಐಡಿಎಐ",
    });
  });

  it("falls back to English, then to what the plan holds", () => {
    expect(documentText(info, "x", "y", "hi")).toEqual({
      name: "Aadhaar card",
      description: "12-digit identity number",
      issuer: "UIDAI",
    });
    expect(documentText(undefined, "Plan name", "Plan issuer", "kn")).toEqual({
      name: "Plan name",
      description: "",
      issuer: "Plan issuer",
    });
  });
});
