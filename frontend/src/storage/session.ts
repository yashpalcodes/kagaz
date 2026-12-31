import type { FieldDef, StateInfo } from "../api/types";
import { initialFlow, type Answer, type FlowState } from "../wizard/flow";

export const SESSION_KEY = "session";
export const SESSION_VERSION = 1 as const;

/** Which screen the person was on. */
export type View = "questions" | "results" | "plan";

const VIEWS: readonly string[] = ["questions", "results", "plan"];
const MAX_LIST = 200;
const DOCUMENT_TYPE = /^[a-z][a-z0-9_]*$/;

/** What is kept on the device. It is checked again every time it is loaded. */
export interface SavedSession {
  version: typeof SESSION_VERSION;
  stateCode: string;
  answers: Record<string, Answer>;
  skipped: string[];
  history: string[];
  /** Documents the family already had, which change the plan. */
  owned: string[];
  /** Documents ticked off as collected, which only track progress. */
  collected: string[];
  includePossible: boolean;
  view: View;
}

export interface Restored {
  flow: FlowState;
  owned: string[];
  collected: string[];
  includePossible: boolean;
  view: View;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= MAX_LIST && value.every((x) => typeof x === "string");

const isAnswer = (value: unknown): value is Answer =>
  typeof value === "string" ||
  typeof value === "boolean" ||
  (typeof value === "number" && Number.isFinite(value));

/** Returns the session when the stored value has the expected shape, otherwise null. */
export function parseSession(raw: unknown): SavedSession | null {
  if (!isRecord(raw) || raw.version !== SESSION_VERSION) return null;
  const { stateCode, answers, skipped, history, owned, collected, includePossible, view } = raw;

  if (typeof stateCode !== "string" || !/^[A-Z]{2}$/.test(stateCode)) return null;
  if (!isRecord(answers) || !Object.values(answers).every(isAnswer)) return null;
  if (
    !isStringList(skipped) ||
    !isStringList(history) ||
    !isStringList(owned) ||
    !isStringList(collected)
  ) {
    return null;
  }
  if (typeof includePossible !== "boolean") return null;
  if (typeof view !== "string" || !VIEWS.includes(view)) return null;

  return {
    version: SESSION_VERSION,
    stateCode,
    answers: answers as Record<string, Answer>,
    skipped,
    history,
    owned,
    collected,
    includePossible,
    view: view as View,
  };
}

function isValidAnswer(def: FieldDef, value: Answer): boolean {
  switch (def.type) {
    case "number":
      return (
        typeof value === "number" &&
        (def.min === undefined || value >= def.min) &&
        (def.max === undefined || value <= def.max) &&
        (!def.integer || Number.isInteger(value))
      );
    case "boolean":
      return typeof value === "boolean";
    case "enum":
      return typeof value === "string" && Boolean(def.values?.includes(value));
  }
}

const unique = (list: readonly string[]) => [...new Set(list)];

/**
 * Turns a saved session into app state, keeping only what is still valid: the state must exist,
 * and answers must belong to a current question and be acceptable for it.
 */
export function restoreSession(
  saved: SavedSession,
  fields: ReadonlyMap<string, FieldDef>,
  states: readonly StateInfo[],
): Restored | null {
  if (!states.some((s) => s.code === saved.stateCode)) return null;

  const answers = Object.fromEntries(
    Object.entries(saved.answers).filter(([id, value]) => {
      const def = fields.get(id);
      return def !== undefined && isValidAnswer(def, value);
    }),
  );
  const skipped = unique(saved.skipped).filter((id) => fields.has(id) && !(id in answers));

  // The review lists questions in the order they were asked, so every kept question needs a place.
  const known = new Set([...Object.keys(answers), ...skipped]);
  const history = unique(saved.history).filter((id) => known.has(id));
  for (const id of known) if (!history.includes(id)) history.push(id);

  const owned = unique(saved.owned).filter((t) => DOCUMENT_TYPE.test(t));
  const collected = unique(saved.collected).filter(
    (t) => DOCUMENT_TYPE.test(t) && !owned.includes(t),
  );

  return {
    flow: { ...initialFlow, stateCode: saved.stateCode, answers, skipped, history },
    owned,
    collected,
    includePossible: saved.includePossible,
    view: saved.view,
  };
}

/** The part of the app state worth keeping. Null until a state is chosen. */
export function toSaved(
  flow: FlowState,
  owned: readonly string[],
  collected: readonly string[],
  includePossible: boolean,
  view: View,
): SavedSession | null {
  if (flow.stateCode === null) return null;
  return {
    version: SESSION_VERSION,
    stateCode: flow.stateCode,
    answers: { ...flow.answers },
    skipped: [...flow.skipped],
    history: [...flow.history],
    owned: [...owned],
    collected: [...collected],
    includePossible,
    view,
  };
}
