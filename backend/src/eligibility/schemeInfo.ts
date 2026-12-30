import type { SchemeDef, SchemeText } from "../data/schemeTypes";
import { applicableSchemes } from "./evaluateSchemes";

/** What a client needs to describe a scheme: text in every language, the source and where to apply. */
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
  /** The central scheme that this state scheme replaces, if any. */
  replaces: string | null;
  text: Record<string, SchemeText>;
}

/** Schemes that apply in a state. A state overlay inherits what it does not define from its parent. */
export function schemeInfos(schemes: readonly SchemeDef[], stateCode: string): SchemeInfo[] {
  const byId = new Map(schemes.map((s) => [s.id, s] as const));
  return applicableSchemes(schemes, stateCode).map((s) => {
    const parent = s.extends ? byId.get(s.extends) : undefined;
    return {
      id: s.id,
      level: s.level,
      state: s.state ?? null,
      category: s.category,
      name: s.name,
      benefit: s.benefit_summary ?? parent?.benefit_summary ?? null,
      nodalAgency: s.nodal_agency ?? parent?.nodal_agency ?? null,
      applyPortal: s.apply_portal ?? parent?.apply_portal ?? null,
      sourceUrl: s.source_url,
      lastVerified: s.last_verified,
      replaces: s.level === "state" && parent ? parent.id : null,
      text: s.text ?? {},
    };
  });
}
