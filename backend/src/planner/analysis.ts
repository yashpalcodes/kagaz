import { GraphError, type DocumentGraph } from "./graph";

/** Returns one prerequisite cycle as a path such as ["a", "b", "a"], or null when there is none. */
export function findCycle(graph: DocumentGraph): string[] | null {
  const mark = new Map<string, "visiting" | "done">();

  const visit = (type: string, trail: string[]): string[] | null => {
    const state = mark.get(type);
    if (state === "done") return null;
    if (state === "visiting") return [...trail.slice(trail.indexOf(type)), type];
    mark.set(type, "visiting");
    for (const dep of graph.dependencies(type)) {
      const found = visit(dep, [...trail, type]);
      if (found) return found;
    }
    mark.set(type, "done");
    return null;
  };

  for (const type of graph.types()) {
    const found = visit(type, []);
    if (found) return found;
  }
  return null;
}

/** Every document reachable from the roots through any alternative, roots included. */
export function closure(graph: DocumentGraph, roots: readonly string[]): string[] {
  for (const root of roots) {
    if (!graph.has(root))
      throw new GraphError(`${graph.stateCode}: no document "${root}" in this graph`);
  }
  const seen = new Set<string>();
  const queue = [...roots];
  for (let i = 0; i < queue.length; i++) {
    const type = queue[i];
    if (seen.has(type) || !graph.has(type)) continue;
    seen.add(type);
    queue.push(...graph.dependencies(type));
  }
  return [...seen].sort();
}

/**
 * Documents that can never be obtained. A document is obtainable when every AND group has at
 * least one obtainable alternative, so a loop with no way out, or a requirement that does not
 * exist, makes a document unobtainable.
 */
export function unobtainable(graph: DocumentGraph): string[] {
  const obtainable = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const type of graph.types()) {
      if (obtainable.has(type)) continue;
      const ready = graph
        .prerequisites(type)
        .every((group) => group.some((d) => obtainable.has(d)));
      if (ready) {
        obtainable.add(type);
        changed = true;
      }
    }
  }
  return graph.types().filter((type) => !obtainable.has(type));
}
