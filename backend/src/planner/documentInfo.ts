import type { DataPack } from "../data/types";
import type { DocumentGraph } from "./graph";

/** What a client needs to describe a document: text in every language, issuer, portal and status. */
export interface DocumentInfo {
  type: string;
  name: string;
  description: string | null;
  /** Name and description in other languages, keyed by language code. */
  text: Record<string, { name?: string; description?: string }>;
  issuer: string;
  issuerText: Record<string, string>;
  portalUrl: string | null;
  validityMonths: number | null;
  verified: boolean;
  source: "central" | "state";
}

/** Every document of a state graph, alphabetical by type. */
export function documentInfos(graph: DocumentGraph, pack: DataPack): DocumentInfo[] {
  const defs = new Map(pack.types.map((t) => [t.id, t] as const));
  return graph.types().map((type) => {
    const node = graph.get(type);
    const def = defs.get(type);
    return {
      type,
      name: node.name,
      description: def?.description ?? null,
      text: def?.text ?? {},
      issuer: node.issuer,
      issuerText: node.issuerText ?? {},
      portalUrl: node.portalUrl ?? null,
      validityMonths: node.validityMonths ?? null,
      verified: node.verified,
      source: node.source,
    };
  });
}
