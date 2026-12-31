import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import type {
  DocumentInfo,
  EligibilityResponse,
  FieldDef,
  PlanResponse,
  SchemeInfo,
  StateInfo,
} from "../api/types";
import {
  answerQuestion,
  answersKey,
  chooseScreen,
  chooseState,
  editQuestion,
  goBack,
  initialFlow,
  pendingQuestions,
  reopenQuestions,
  skipQuestion,
  type Answer,
  type FlowState,
  type Screen,
} from "./flow";
import { toggleItem } from "./planView";

export type Catalog =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; states: StateInfo[]; fields: Map<string, FieldDef> };

export interface Counts {
  eligible: number;
  possible: number;
}

/** Holds the wizard's state and talks to the API. All question logic lives in flow.ts. */
export function useWizard() {
  const [flow, setFlow] = useState<FlowState>(initialFlow);
  const [catalog, setCatalog] = useState<Catalog>({ status: "loading" });
  const [result, setResult] = useState<{ key: string; data: EligibilityResponse } | null>(null);
  const [failed, setFailed] = useState(false);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [eligibilityAttempt, setEligibilityAttempt] = useState(0);
  const [showResults, setShowResults] = useState(false);
  const [infoState, setInfoState] = useState<{
    code: string;
    infos: Map<string, SchemeInfo>;
  } | null>(null);

  const [showPlan, setShowPlan] = useState(false);
  const [owned, setOwned] = useState<string[]>([]);
  const [includePossible, setIncludePossible] = useState(false);
  const [planState, setPlanState] = useState<{
    key: string;
    base: string;
    data: PlanResponse;
  } | null>(null);
  const [planFailed, setPlanFailed] = useState(false);
  const [planAttempt, setPlanAttempt] = useState(0);
  const [docState, setDocState] = useState<{
    code: string;
    docs: Map<string, DocumentInfo>;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setCatalog({ status: "loading" });
    Promise.all([api.states(controller.signal), api.fields(controller.signal)])
      .then(([states, fields]) =>
        setCatalog({
          status: "ready",
          states,
          fields: new Map(fields.map((f) => [f.id, f] as const)),
        }),
      )
      .catch(() => {
        if (!controller.signal.aborted) setCatalog({ status: "error" });
      });
    return () => controller.abort();
  }, [catalogAttempt]);

  const key = flow.stateCode === null ? null : answersKey(flow.stateCode, flow.answers);

  useEffect(() => {
    if (key === null || flow.stateCode === null) return;
    const controller = new AbortController();
    setFailed(false);
    api
      .eligibility(flow.stateCode, { ...flow.answers }, controller.signal)
      .then((data) => setResult({ key, data }))
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [key, eligibilityAttempt]);

  // Scheme and document details are only a nicety. Without them the app shows names alone.
  useEffect(() => {
    const code = flow.stateCode;
    if (code === null) return;
    const controller = new AbortController();
    api
      .schemes(code, controller.signal)
      .then((list) => setInfoState({ code, infos: new Map(list.map((i) => [i.id, i] as const)) }))
      .catch(() => {
        if (!controller.signal.aborted) setInfoState({ code, infos: new Map() });
      });
    api
      .documents(code, controller.signal)
      .then((list) => setDocState({ code, docs: new Map(list.map((d) => [d.type, d] as const)) }))
      .catch(() => {
        if (!controller.signal.aborted) setDocState({ code, docs: new Map() });
      });
    return () => controller.abort();
  }, [flow.stateCode]);

  const planKey = key === null ? null : JSON.stringify([key, [...owned].sort(), includePossible]);

  useEffect(() => {
    if (!showPlan || key === null || planKey === null || flow.stateCode === null) return;
    const controller = new AbortController();
    setPlanFailed(false);
    api
      .plan(flow.stateCode, { ...flow.answers }, owned, includePossible, controller.signal)
      .then((data) => setPlanState({ key: planKey, base: key, data }))
      .catch(() => {
        if (!controller.signal.aborted) setPlanFailed(true);
      });
    return () => controller.abort();
  }, [showPlan, planKey, planAttempt]);

  // A response is only used for the exact answers it was asked about.
  const loaded = key !== null && result?.key === key ? result.data : null;
  const pending = loaded ? pendingQuestions(flow, loaded.nextQuestions) : null;
  const screen: Screen = chooseScreen(flow, pending, failed);
  const counts: Counts | null = loaded
    ? { eligible: loaded.eligible.length, possible: loaded.possible.length }
    : null;
  const infos = infoState !== null && infoState.code === flow.stateCode ? infoState.infos : null;
  const docs = docState !== null && docState.code === flow.stateCode ? docState.docs : null;

  // The previous plan stays on screen while a new one loads, as long as the answers are the same.
  const usablePlan = planState !== null && planState.base === key ? planState : null;
  const plan = usablePlan?.data ?? null;
  const planBusy = usablePlan !== null && usablePlan.key !== planKey && !planFailed;

  const retry = useCallback(() => {
    if (catalog.status === "error") setCatalogAttempt((n) => n + 1);
    else if (planFailed) setPlanAttempt((n) => n + 1);
    else setEligibilityAttempt((n) => n + 1);
  }, [catalog.status, planFailed]);

  // Any change to the questions closes the results and the plan.
  const change = (next: (f: FlowState) => FlowState) => {
    setShowResults(false);
    setShowPlan(false);
    setFlow(next);
  };

  return {
    flow,
    catalog,
    screen,
    counts,
    eligibility: loaded,
    infos,
    docs,
    showResults,
    showPlan,
    plan,
    planBusy,
    planFailed,
    owned,
    includePossible,
    retry,
    actions: {
      chooseState: (code: string) => {
        setOwned([]);
        setIncludePossible(false);
        change((f) => chooseState(f, code));
      },
      answer: (field: string, value: Answer) => change((f) => answerQuestion(f, field, value)),
      skip: (field: string) => change((f) => skipQuestion(f, field)),
      back: () => change((f) => goBack(f)),
      edit: (field: string) => change((f) => editQuestion(f, field)),
      answerMore: (fields: string[]) => change((f) => reopenQuestions(f, fields)),
      viewResults: () => setShowResults(true),
      changeAnswers: () => setShowResults(false),
      viewPlan: () => setShowPlan(true),
      closePlan: () => setShowPlan(false),
      toggleOwned: (type: string) => setOwned((list) => toggleItem(list, type)),
      setIncludePossible,
    },
  };
}
