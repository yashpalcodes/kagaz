import type { DocumentGraph } from "../planner/graph";
import type { Profile } from "../rules/evaluate";
import type { AppContext } from "./context";
import { ApiError } from "./errors";
import { validateProfile } from "./validateProfile";

export interface EligibilityRequest {
  state: string;
  profile: Profile;
}

export interface PlanRequest extends EligibilityRequest {
  graph: DocumentGraph;
  owned: string[];
  includePossible: boolean;
}

const MAX_OWNED = 50;

function asObject(body: unknown): Record<string, unknown> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new ApiError(
      400,
      "invalid_request",
      "Send a JSON object with Content-Type: application/json",
    );
  }
  return body as Record<string, unknown>;
}

function parseCommon(
  body: Record<string, unknown>,
  allowed: readonly string[],
  ctx: AppContext,
  errors: string[],
): { state: string; profile: Profile } {
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) errors.push(`${key}: unknown property`);
  }

  let state = "";
  const raw = body.state;
  if (typeof raw !== "string" || raw.trim() === "") {
    errors.push("state: required, a state code such as KA");
  } else {
    state = raw.trim().toUpperCase();
    if (!ctx.graphs.has(state)) {
      errors.push(
        `state: unknown state "${raw}". Available: ${[...ctx.graphs.keys()].sort().join(", ")}`,
      );
    }
  }

  let profile: Profile = {};
  if (body.profile === undefined) {
    errors.push("profile: required (use {} when nothing is answered yet)");
  } else {
    const checked = validateProfile(body.profile, ctx.fields);
    errors.push(...checked.errors);
    profile = checked.profile;
  }
  return { state, profile };
}

function fail(errors: string[]): never {
  throw new ApiError(400, "invalid_request", "The request is not valid", errors);
}

export function parseEligibility(body: unknown, ctx: AppContext): EligibilityRequest {
  const obj = asObject(body);
  const errors: string[] = [];
  const common = parseCommon(obj, ["state", "profile"], ctx, errors);
  if (errors.length > 0) fail(errors);
  return common;
}

export function parsePlan(body: unknown, ctx: AppContext): PlanRequest {
  const obj = asObject(body);
  const errors: string[] = [];
  const common = parseCommon(obj, ["state", "profile", "owned", "includePossible"], ctx, errors);
  const graph = ctx.graphs.get(common.state);

  let owned: string[] = [];
  if (obj.owned !== undefined) {
    if (!Array.isArray(obj.owned) || obj.owned.some((d) => typeof d !== "string")) {
      errors.push("owned: must be a list of document types");
    } else if (obj.owned.length > MAX_OWNED) {
      errors.push(`owned: at most ${MAX_OWNED} documents`);
    } else {
      owned = [...new Set(obj.owned as string[])];
      for (const type of owned) {
        if (graph && !graph.has(type)) errors.push(`owned: unknown document "${type}"`);
      }
    }
  }

  let includePossible = false;
  if (obj.includePossible !== undefined) {
    if (typeof obj.includePossible === "boolean") includePossible = obj.includePossible;
    else errors.push("includePossible: must be true or false");
  }

  if (errors.length > 0 || !graph) fail(errors);
  return { ...common, graph, owned, includePossible };
}

/** Reads a required state code from a query string. */
export function parseStateQuery(value: unknown, ctx: AppContext): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ApiError(400, "invalid_request", "The request is not valid", [
      "state: required, a state code such as KA",
    ]);
  }
  const state = value.trim().toUpperCase();
  if (!ctx.graphs.has(state)) {
    throw new ApiError(400, "invalid_request", "The request is not valid", [
      `state: unknown state "${value}". Available: ${[...ctx.graphs.keys()].sort().join(", ")}`,
    ]);
  }
  return state;
}
