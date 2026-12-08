import { GraphError, type DocumentGraph } from "./graph";

export class PlanError extends Error {}

/** Upper bound on explored options, so a pathological request fails instead of hanging. */
export const MAX_SEARCH_STEPS = 200_000;

export interface PlanStep {
  /** Position in the plan, starting at 1. */
  order: number;
  /** Documents in the same wave can be started at the same time. Wave 1 can start now. */
  wave: number;
  type: string;
  name: string;
  issuer: string;
  portalUrl?: string;
  validityMonths?: number;
  verified: boolean;
  source: "central" | "state";
  /** Document types in this plan that must be obtained before this one. */
  waitsFor: string[];
}

export interface DocumentPlan {
  steps: PlanStep[];
  /** Documents the family already has that the plan relies on. */
  alreadyHave: { type: string; name: string }[];
}

/**
 * Plans how to obtain documents.
 * `requirements` is a list of AND-of-OR groups: every group must be satisfied, and a group is
 * satisfied by any one of its documents. `owned` lists document types already held.
 */
export function planDocuments(
  graph: DocumentGraph,
  requirements: readonly (readonly string[])[],
  owned: Iterable<string> = [],
): DocumentPlan {
  const have = new Set(owned);
  const groups = requirements.map((group) => [...group]);
  const chosen = chooseDocuments(graph, groups, have);
  return orderPlan(graph, chosen, groups, have);
}

/** Finds the smallest set of documents to obtain. Ties go to the alternative listed first. */
function chooseDocuments(
  graph: DocumentGraph,
  groups: string[][],
  have: ReadonlySet<string>,
): string[] {
  const result: { best: string[] | null } = { best: null };
  let explored = 0;

  const search = (pending: string[][], chosen: string[]): void => {
    if (++explored > MAX_SEARCH_STEPS) {
      throw new PlanError(`Plan is too complex: more than ${MAX_SEARCH_STEPS} options explored`);
    }
    if (result.best && chosen.length >= result.best.length) return;

    // Groups that are already satisfied stay satisfied, because choices are only ever added.
    const open = pending.findIndex((g) => !g.some((d) => have.has(d) || chosen.includes(d)));
    if (open === -1) {
      result.best = chosen;
      return;
    }

    const group = pending[open];
    const options = group.filter((d) => graph.has(d));
    if (options.length === 0) {
      throw new PlanError(
        `${graph.stateCode}: no way to obtain ${group.join(" or ") || "an empty group"}`,
      );
    }
    const rest = pending.slice(open + 1);
    for (const option of options) {
      search([...graph.prerequisites(option), ...rest], [...chosen, option]);
    }
  };

  search(groups, []);
  return result.best ?? [];
}

function orderPlan(
  graph: DocumentGraph,
  chosen: string[],
  groups: string[][],
  have: ReadonlySet<string>,
): DocumentPlan {
  const inPlan = new Set(chosen);

  // A document waits for plan members in each group that the family cannot already satisfy.
  const waitsFor = (type: string): string[] => {
    const needed = new Set<string>();
    for (const group of graph.prerequisites(type)) {
      if (group.some((d) => have.has(d))) continue;
      for (const d of group) if (inPlan.has(d)) needed.add(d);
    }
    return [...needed].sort();
  };

  const waits = new Map(chosen.map((type) => [type, waitsFor(type)] as const));
  const waves = new Map<string, number>();
  const visiting = new Set<string>();

  const waveOf = (type: string): number => {
    const known = waves.get(type);
    if (known !== undefined) return known;
    if (visiting.has(type))
      throw new PlanError(`${graph.stateCode}: circular prerequisites at "${type}"`);
    visiting.add(type);
    const wave = 1 + Math.max(0, ...(waits.get(type) ?? []).map(waveOf));
    visiting.delete(type);
    waves.set(type, wave);
    return wave;
  };

  const ordered = [...chosen].sort((a, b) => waveOf(a) - waveOf(b) || a.localeCompare(b));

  const steps: PlanStep[] = ordered.map((type, i) => {
    const node = graph.get(type);
    return {
      order: i + 1,
      wave: waveOf(type),
      type,
      name: node.name,
      issuer: node.issuer,
      portalUrl: node.portalUrl,
      validityMonths: node.validityMonths,
      verified: node.verified,
      source: node.source,
      waitsFor: waits.get(type) ?? [],
    };
  });

  const considered = [...groups, ...chosen.flatMap((type) => graph.prerequisites(type))];
  const used = new Set(
    considered.flatMap((group) => group.filter((d) => have.has(d) && graph.has(d))),
  );
  const alreadyHave = [...used].sort().map((type) => ({ type, name: graph.get(type).name }));

  return { steps, alreadyHave };
}

export { GraphError };
