export type Translations = Record<string, string>;

export type FieldType = "number" | "boolean" | "enum";

export interface FieldDef {
  id: string;
  type: FieldType;
  label: string;
  unit?: string;
  min?: number;
  max?: number;
  values?: string[];
  integer?: boolean;
  question?: Translations;
  hint?: Translations;
  options?: Record<string, Translations>;
}

export interface StateInfo {
  code: string;
  name: string;
  names?: Translations;
  status: string;
  languages: string[];
  schemeCount: number;
}

export interface NextQuestion {
  field: string;
  label: string;
  schemeIds: string[];
}

export type Op = "eq" | "neq" | "lt" | "lte" | "gt" | "gte" | "in" | "not_in";

export type Scalar = string | number | boolean;

/** One condition behind a result, with the answer that was used. */
export interface Reason {
  field: string;
  op: Op;
  expected: Scalar | Array<string | number>;
  actual: Scalar;
}

export interface SchemeResult {
  id: string;
  name: string;
  level: "central" | "state";
  result: "pass" | "fail" | "unknown";
  /** English sentences. The app renders `reasons` itself so it can translate them. */
  because: string[];
  reasons: Reason[];
  /** Profile fields that would settle an unknown result. */
  needs: string[];
}

export interface EligibilityResponse {
  state: string;
  eligible: SchemeResult[];
  possible: SchemeResult[];
  notEligible: SchemeResult[];
  nextQuestions: NextQuestion[];
}

export interface SchemeText {
  name?: string;
  summary?: string;
  benefit?: string;
  caveat?: string;
}

export interface SchemeInfo {
  id: string;
  level: "central" | "state";
  state: string | null;
  category: string;
  name: string;
  benefit: string | null;
  nodalAgency: string | null;
  applyPortal: string | null;
  sourceUrl: string;
  lastVerified: string;
  replaces: string | null;
  text: Record<string, SchemeText>;
}

export interface DocumentText {
  name?: string;
  description?: string;
}

export interface DocumentInfo {
  type: string;
  name: string;
  description: string | null;
  text: Record<string, DocumentText>;
  issuer: string;
  issuerText: Record<string, string>;
  portalUrl: string | null;
  validityMonths: number | null;
  verified: boolean;
  source: "central" | "state";
}

export interface PlanStepData {
  order: number;
  wave: number;
  type: string;
  name: string;
  issuer: string;
  portalUrl?: string;
  validityMonths?: number;
  verified: boolean;
  source: "central" | "state";
  /** Documents in this plan to get before this one. */
  waitsFor: string[];
  /** Schemes (by id) that need this document. */
  servedBy: string[];
}

export interface PlanResponse extends EligibilityResponse {
  replaced: { central: string; by: string }[];
  conflicts: { schemes: [string, string] }[];
  plan: {
    steps: PlanStepData[];
    alreadyHave: { type: string; name: string }[];
    byScheme: Record<string, string[]>;
  };
  schemeNames: Record<string, string>;
}
