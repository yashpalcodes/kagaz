import type { DocumentGraph } from "./graph";
import { planDocuments, type DocumentPlan, type PlanStep } from "./plan";

/** The document requirements of one scheme, as AND-of-OR groups. */
export interface SchemeDocuments {
  id: string;
  groups: readonly (readonly string[])[];
}

export interface MergedStep extends PlanStep {
  /** Schemes (by id, sorted) that need this document, directly or through a prerequisite. */
  servedBy: string[];
}

export interface MergedPlan {
  steps: MergedStep[];
  alreadyHave: DocumentPlan["alreadyHave"];
  /** For each scheme, the plan documents it needs, in plan order. Empty when nothing is needed. */
  byScheme: Record<string, string[]>;
}

/** Plans every scheme's documents together, so shared documents are obtained once. */
export function mergePlans(
  graph: DocumentGraph,
  items: readonly SchemeDocuments[],
  owned: Iterable<string> = [],
): MergedPlan {
  const have = new Set(owned);
  const plan = planDocuments(
    graph,
    items.flatMap((item) => item.groups),
    have,
  );
  const inPlan = new Set(plan.steps.map((s) => s.type));

  const byScheme: Record<string, string[]> = {};
  const servedBy = new Map<string, string[]>();
  for (const item of items) {
    const needed = stepsNeededBy(graph, inPlan, have, item.groups);
    byScheme[item.id] = plan.steps.filter((s) => needed.has(s.type)).map((s) => s.type);
    for (const type of needed) servedBy.set(type, [...(servedBy.get(type) ?? []), item.id]);
  }

  return {
    steps: plan.steps.map((s) => ({ ...s, servedBy: [...(servedBy.get(s.type) ?? [])].sort() })),
    alreadyHave: plan.alreadyHave,
    byScheme,
  };
}

/** Plan documents a scheme relies on: the first plan member of each group, and its prerequisites. */
function stepsNeededBy(
  graph: DocumentGraph,
  inPlan: ReadonlySet<string>,
  have: ReadonlySet<string>,
  groups: readonly (readonly string[])[],
): Set<string> {
  const needed = new Set<string>();
  const visit = (group: readonly string[]): void => {
    if (group.some((d) => have.has(d))) return;
    const pick = group.find((d) => inPlan.has(d));
    if (pick === undefined || needed.has(pick)) return;
    needed.add(pick);
    for (const prerequisite of graph.prerequisites(pick)) visit(prerequisite);
  };
  groups.forEach(visit);
  return needed;
}
