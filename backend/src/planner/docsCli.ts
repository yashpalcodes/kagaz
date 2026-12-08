import { loadDataPack } from "../data/load";
import { buildDocumentGraph } from "./build";
import { planDocuments } from "./plan";
import { renderPlan } from "./renderPlan";

const args = process.argv.slice(2);
const [state, docs] = args;
const haveAt = args.indexOf("--have");
const have = haveAt >= 0 && args[haveAt + 1] ? args[haveAt + 1].split(",") : [];

if (!state || !docs || docs.startsWith("--")) {
  console.error(
    "Usage: npm run plan:docs -- <STATE_CODE> <doc1,doc2,...> [--have <doc1,doc2,...>]",
  );
  process.exit(1);
}

try {
  const graph = buildDocumentGraph(await loadDataPack(), state);
  const requirements = docs.split(",").map((d) => [d]);
  console.log(renderPlan(planDocuments(graph, requirements, have)));
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
