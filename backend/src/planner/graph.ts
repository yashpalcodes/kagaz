export class GraphError extends Error {}

/** A document as obtained in one state. */
export interface DocumentNode {
  type: string;
  name: string;
  issuer: string;
  /** The issuer's name in other languages, keyed by language code. */
  issuerText?: Record<string, string>;
  portalUrl?: string;
  validityMonths?: number;
  /** True when the variant carries both a source URL and a verification date. */
  verified: boolean;
  /** Whether the variant came from the central default or a state pack. */
  source: "central" | "state";
  /** Outer list = AND (every group is needed). Inner list = OR (any one document works). */
  prerequisites: string[][];
}

/** Document dependency graph for one state, with central defaults and state overrides merged. */
export class DocumentGraph {
  constructor(
    readonly stateCode: string,
    private readonly nodes: ReadonlyMap<string, DocumentNode>,
  ) {}

  has(type: string): boolean {
    return this.nodes.has(type);
  }

  get(type: string): DocumentNode {
    const node = this.nodes.get(type);
    if (!node) throw new GraphError(`${this.stateCode}: no document "${type}" in this graph`);
    return node;
  }

  /** All document types in the graph, alphabetical. */
  types(): string[] {
    return [...this.nodes.keys()].sort();
  }

  /** AND-of-OR groups for a type. Empty for an unknown type or a document with no prerequisites. */
  prerequisites(type: string): string[][] {
    return this.nodes.get(type)?.prerequisites ?? [];
  }

  /** Every document that appears anywhere in a type's prerequisites, without repeats. */
  dependencies(type: string): string[] {
    return [...new Set(this.prerequisites(type).flat())];
  }
}
