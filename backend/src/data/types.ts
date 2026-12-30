export type StateStatus = "verified" | "partial" | "community";

export interface StateMeta {
  code: string;
  name: string;
  status: StateStatus;
  languages: string[];
  /** Optional names in other languages, keyed by language code. */
  names?: Record<string, string>;
}

export interface DocumentTypeDef {
  id: string;
  name: string;
  description?: string;
  /** Name and description in other languages. English comes from the fields above. */
  text?: Record<string, { name?: string; description?: string }>;
}

export interface DocumentVariantDef {
  type: string;
  issuer: string;
  /** The issuer's name in other languages, keyed by language code. */
  issuer_text?: Record<string, string>;
  portal_url?: string;
  validity_months?: number;
  source_url?: string;
  last_verified?: string;
  /** Outer list = AND (every group is needed). Inner list = OR (any one document works). */
  prerequisites?: string[][];
}

export interface StateEntry {
  /** Folder name under data/states. Must equal meta.code. */
  dir: string;
  meta: StateMeta;
  variants: DocumentVariantDef[];
}

export interface DataPack {
  types: DocumentTypeDef[];
  central: DocumentVariantDef[];
  states: StateEntry[];
}
