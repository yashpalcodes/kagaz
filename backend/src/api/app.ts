import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { applicableSchemes } from "../eligibility/evaluateSchemes";
import { recommend } from "../eligibility/recommend";
import { schemeInfos } from "../eligibility/schemeInfo";
import { summarizeEligibility } from "../eligibility/summary";
import { documentInfos } from "../planner/documentInfo";
import { PlanError } from "../planner/plan";
import type { AppContext } from "./context";
import { ApiError, errorBody } from "./errors";
import { parseEligibility, parsePlan, parseStateQuery } from "./request";

export interface AppOptions {
  /** Origin allowed to call the API from a browser. Defaults to CORS_ORIGIN or the Vite dev server. */
  corsOrigin?: string;
}

const MAX_BODY = "100kb";

export function createApp(ctx: AppContext, options: AppOptions = {}): Express {
  const app = express();
  const origin = options.corsOrigin ?? process.env.CORS_ORIGIN ?? "http://localhost:5173";

  app.disable("x-powered-by");

  app.use((req, res, next) => {
    // Responses can describe a family's situation, so they are never cached.
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });
  app.use(express.json({ limit: MAX_BODY }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/states", (_req, res) => {
    const states = ctx.pack.states
      .map(({ meta }) => ({
        code: meta.code,
        name: meta.name,
        names: meta.names ?? {},
        status: meta.status,
        languages: meta.languages,
        schemeCount: applicableSchemes(ctx.schemes, meta.code).length,
      }))
      .sort((a, b) => a.code.localeCompare(b.code));
    res.json({ states });
  });

  app.get("/profile-fields", (_req, res) => {
    res.json({ fields: [...ctx.fields.values()] });
  });

  app.get("/documents", (req, res) => {
    const state = parseStateQuery(req.query.state, ctx);
    const graph = ctx.graphs.get(state);
    res.json({ state, documents: graph ? documentInfos(graph, ctx.pack) : [] });
  });

  app.get("/schemes", (req, res) => {
    const state = parseStateQuery(req.query.state, ctx);
    res.json({ state, schemes: schemeInfos(ctx.schemes, state) });
  });

  app.post("/eligibility", (req, res) => {
    const { state, profile } = parseEligibility(req.body, ctx);
    res.json(summarizeEligibility(ctx.schemes, profile, state, ctx.fields));
  });

  app.post("/plan", (req, res) => {
    const { state, profile, graph, owned, includePossible } = parsePlan(req.body, ctx);
    res.json(recommend(ctx.schemes, profile, state, ctx.fields, graph, { owned, includePossible }));
  });

  app.use((_req, res) => {
    res.status(404).json(errorBody("not_found", "No such route"));
  });

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const known = toApiError(err);
    if (known) {
      res.status(known.status).json(errorBody(known.code, known.message, known.details));
      return;
    }
    // Only the error is logged, never the request body.
    console.error(err instanceof Error ? (err.stack ?? err.message) : err);
    res.status(500).json(errorBody("internal_error", "Something went wrong"));
  });

  return app;
}

function toApiError(err: unknown): ApiError | null {
  if (err instanceof ApiError) return err;
  if (err instanceof PlanError) return new ApiError(422, "plan_failed", err.message);
  const type = (err as { type?: string } | null)?.type;
  if (type === "entity.parse.failed")
    return new ApiError(400, "invalid_json", "The request body is not valid JSON");
  if (type === "entity.too.large")
    return new ApiError(413, "payload_too_large", `The request body is larger than ${MAX_BODY}`);
  return null;
}
