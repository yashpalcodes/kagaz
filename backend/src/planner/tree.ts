import { GraphError, type DocumentGraph } from "./graph";

/** Plain-text dependency tree for one document, for debugging and demos. */
export function renderTree(graph: DocumentGraph, root: string): string {
  if (!graph.has(root))
    throw new GraphError(`${graph.stateCode}: no document "${root}" in this graph`);
  const lines: string[] = [];

  const walk = (type: string, depth: number, tag: string) => {
    const node = graph.get(type);
    const pad = "  ".repeat(depth);
    lines.push(`${pad}${tag}${node.name}`);
    for (const group of node.prerequisites) {
      if (group.length === 1) {
        walk(group[0], depth + 1, "needs ");
      } else {
        lines.push(`${pad}  needs one of:`);
        for (const alternative of group) walk(alternative, depth + 2, "- ");
      }
    }
  };

  walk(root, 0, "");
  return lines.join("\n");
}
