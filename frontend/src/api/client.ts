import type {
  DocumentInfo,
  EligibilityResponse,
  FieldDef,
  PlanResponse,
  SchemeInfo,
  StateInfo,
} from "./types";

export const API_BASE: string = import.meta.env.VITE_API_URL ?? "/api";

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, init);
  } catch (err) {
    if (init?.signal?.aborted) throw err;
    throw new ApiFailure(0, "The service could not be reached");
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let details: string[] = [];
    try {
      const body = (await res.json()) as { error?: { message?: string; details?: string[] } };
      message = body.error?.message ?? message;
      details = body.error?.details ?? [];
    } catch {
      // The error body was not JSON. The generic message is used.
    }
    throw new ApiFailure(res.status, message, details);
  }
  return (await res.json()) as T;
}

const post = (body: unknown, signal?: AbortSignal): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
  signal,
});

type Profile = Record<string, string | number | boolean>;

export const api = {
  states: (signal?: AbortSignal) =>
    request<{ states: StateInfo[] }>("/states", { signal }).then((r) => r.states),

  fields: (signal?: AbortSignal) =>
    request<{ fields: FieldDef[] }>("/profile-fields", { signal }).then((r) => r.fields),

  schemes: (state: string, signal?: AbortSignal) =>
    request<{ schemes: SchemeInfo[] }>(`/schemes?state=${encodeURIComponent(state)}`, {
      signal,
    }).then((r) => r.schemes),

  documents: (state: string, signal?: AbortSignal) =>
    request<{ documents: DocumentInfo[] }>(`/documents?state=${encodeURIComponent(state)}`, {
      signal,
    }).then((r) => r.documents),

  eligibility: (state: string, profile: Profile, signal?: AbortSignal) =>
    request<EligibilityResponse>("/eligibility", post({ state, profile }, signal)),

  plan: (
    state: string,
    profile: Profile,
    owned: string[],
    includePossible: boolean,
    signal?: AbortSignal,
  ) => request<PlanResponse>("/plan", post({ state, profile, owned, includePossible }, signal)),
};
