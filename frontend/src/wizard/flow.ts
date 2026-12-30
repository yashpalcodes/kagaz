import type { NextQuestion } from "../api/types";

export type Answer = string | number | boolean;

export interface FlowState {
  stateCode: string | null;
  answers: Readonly<Record<string, Answer>>;
  /** Questions the person chose to skip. They are not asked again. */
  skipped: readonly string[];
  /** Questions answered or skipped, in the order they were asked. */
  history: readonly string[];
  /** A question to show next, whatever the queue says (after Back or Change). */
  forced: string | null;
  /** True when `forced` came from "Change" on the review screen. */
  fromReview: boolean;
  /** Answers removed by Back, kept only to prefill the input when it is asked again. */
  remembered: Readonly<Record<string, Answer>>;
}

export const initialFlow: FlowState = {
  stateCode: null,
  answers: {},
  skipped: [],
  history: [],
  forced: null,
  fromReview: false,
  remembered: {},
};

const without = (list: readonly string[], item: string) => list.filter((x) => x !== item);

const omit = <T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));

/** Picking a state starts the questions from scratch. */
export function chooseState(_flow: FlowState, code: string): FlowState {
  return { ...initialFlow, stateCode: code };
}

export function answerQuestion(flow: FlowState, field: string, value: Answer): FlowState {
  return {
    ...flow,
    answers: { ...flow.answers, [field]: value },
    skipped: without(flow.skipped, field),
    history: [...without(flow.history, field), field],
    forced: null,
    fromReview: false,
    remembered: omit(flow.remembered, field),
  };
}

export function skipQuestion(flow: FlowState, field: string): FlowState {
  return {
    ...flow,
    answers: omit(flow.answers, field),
    skipped: [...without(flow.skipped, field), field],
    history: [...without(flow.history, field), field],
    forced: null,
    fromReview: false,
    remembered: omit(flow.remembered, field),
  };
}

/**
 * Back. Cancels a change started from the review screen, or otherwise reopens the question
 * that was asked last. With nothing left to undo, it returns to the state screen.
 */
export function goBack(flow: FlowState): FlowState {
  if (flow.forced !== null && flow.fromReview) return { ...flow, forced: null, fromReview: false };

  const last = flow.history[flow.history.length - 1];
  if (last === undefined) return initialFlow;

  const old = flow.answers[last];
  return {
    ...flow,
    answers: omit(flow.answers, last),
    skipped: without(flow.skipped, last),
    history: flow.history.slice(0, -1),
    forced: last,
    fromReview: false,
    remembered: old === undefined ? flow.remembered : { ...flow.remembered, [last]: old },
  };
}

/** "Change" on the review screen: ask this question again, keeping everything else. */
export function editQuestion(flow: FlowState, field: string): FlowState {
  return { ...flow, forced: field, fromReview: true };
}

/** The value to show in the input when a question is asked: the current answer, or an undone one. */
export function prefillFor(flow: FlowState, field: string): Answer | undefined {
  return flow.answers[field] ?? flow.remembered[field];
}

/** Fields still worth asking: needed by some scheme, not answered and not skipped. */
export function pendingQuestions(flow: FlowState, queue: readonly NextQuestion[]): string[] {
  const skipped = new Set(flow.skipped);
  return queue.map((q) => q.field).filter((f) => !skipped.has(f) && flow.answers[f] === undefined);
}

export interface Progress {
  position: number;
  total: number;
}

/** Where the person is: questions asked so far, plus this one, plus those still pending. */
export function progress(flow: FlowState, pending: readonly string[], current: string): Progress {
  const asked = flow.history.filter((f) => f !== current).length;
  const rest = pending.filter((f) => f !== current).length;
  return { position: asked + 1, total: asked + 1 + rest };
}

export type Screen =
  | { kind: "state" }
  | { kind: "loading" }
  | { kind: "error" }
  | ({ kind: "question"; field: string } & Progress)
  | { kind: "review" };

/** `pending` is null until the server has answered for the current set of answers. */
export function chooseScreen(
  flow: FlowState,
  pending: readonly string[] | null,
  failed: boolean,
): Screen {
  if (flow.stateCode === null) return { kind: "state" };
  if (flow.forced !== null) {
    return { kind: "question", field: flow.forced, ...progress(flow, pending ?? [], flow.forced) };
  }
  if (pending === null) return failed ? { kind: "error" } : { kind: "loading" };
  const field = pending[0];
  if (field === undefined) return { kind: "review" };
  return { kind: "question", field, ...progress(flow, pending, field) };
}

/** Identifies a set of answers, so a response is only used for the answers it was asked about. */
export function answersKey(stateCode: string, answers: Readonly<Record<string, Answer>>): string {
  return JSON.stringify([
    stateCode,
    Object.entries(answers).sort(([a], [b]) => a.localeCompare(b)),
  ]);
}

/** Makes skipped questions pending again, so they are asked once more. Answers are kept. */
export function reopenQuestions(flow: FlowState, fields: readonly string[]): FlowState {
  return {
    ...flow,
    skipped: flow.skipped.filter((f) => !fields.includes(f)),
    forced: null,
    fromReview: false,
  };
}
