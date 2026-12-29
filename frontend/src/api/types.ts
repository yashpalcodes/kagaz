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

export interface SchemeBrief {
  id: string;
  name: string;
}

/** The part of POST /eligibility that the wizard uses. */
export interface EligibilityResponse {
  state: string;
  eligible: SchemeBrief[];
  possible: SchemeBrief[];
  notEligible: SchemeBrief[];
  nextQuestions: NextQuestion[];
}
