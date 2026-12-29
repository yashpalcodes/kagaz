export type Op = "eq" | "neq" | "lt" | "lte" | "gt" | "gte" | "in" | "not_in";

export type Scalar = string | number | boolean;

export interface Condition {
  field: string;
  op: Op;
  value: Scalar | Array<string | number>;
}

export type Rule = { all: Rule[] } | { any: Rule[] } | { not: Rule } | Condition;

export type FieldType = "number" | "boolean" | "enum";

/** Text keyed by language code. "en" is required, other languages are optional. */
export type Translations = Record<string, string>;

export interface FieldDef {
  id: string;
  type: FieldType;
  label: string;
  unit?: string;
  min?: number;
  max?: number;
  values?: string[];
  /** Number fields only: the answer must be a whole number. */
  integer?: boolean;
  /** The question the wizard asks, addressed to the person. */
  question?: Translations;
  /** Optional help shown under the question. */
  hint?: Translations;
  /** Enum fields only: the label of each allowed value. */
  options?: Record<string, Translations>;
}

export type RuleMode = "and" | "replace";

export interface RuleOverride {
  rule_mode: RuleMode;
  rule: Rule;
}

/** The parts of a scheme record that the rule system cares about. */
export interface SchemeRuleSource {
  id: string;
  extends?: string;
  rule?: Rule;
  overrides?: RuleOverride;
}
