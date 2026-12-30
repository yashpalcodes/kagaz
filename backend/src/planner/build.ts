import type { DataPack, DocumentVariantDef } from "../data/types";
import { findCycle } from "./analysis";
import { DocumentGraph, GraphError, type DocumentNode } from "./graph";

/** Builds the document graph for a state: central variants first, then the state's overrides. */
export function buildDocumentGraph(pack: DataPack, stateCode: string): DocumentGraph {
  const state = pack.states.find((s) => s.meta.code === stateCode);
  if (!state) throw new GraphError(`No data pack for state "${stateCode}"`);

  const names = new Map(pack.types.map((t) => [t.id, t.name] as const));
  const nodes = new Map<string, DocumentNode>();

  const add = (v: DocumentVariantDef, source: DocumentNode["source"]) => {
    nodes.set(v.type, {
      type: v.type,
      name: names.get(v.type) ?? v.type,
      issuer: v.issuer,
      issuerText: v.issuer_text,
      portalUrl: v.portal_url,
      validityMonths: v.validity_months,
      verified: Boolean(v.source_url && v.last_verified),
      source,
      prerequisites: (v.prerequisites ?? []).map((group) => [...group]),
    });
  };
  for (const v of pack.central) add(v, "central");
  for (const v of state.variants) add(v, "state");

  for (const node of nodes.values()) {
    for (const dep of node.prerequisites.flat()) {
      if (!nodes.has(dep)) {
        throw new GraphError(
          `${stateCode}: ${node.type} requires "${dep}", which has no variant for this state`,
        );
      }
    }
  }

  const graph = new DocumentGraph(stateCode, nodes);
  const cycle = findCycle(graph);
  if (cycle) throw new GraphError(`${stateCode}: circular prerequisites ${cycle.join(" -> ")}`);
  return graph;
}
