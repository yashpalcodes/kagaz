import { loadDataPack } from "../data/load";
import { buildDocumentGraph } from "./build";
import { renderTree } from "./tree";

const [state, document] = process.argv.slice(2);
if (!state || !document) {
  console.error("Usage: npm run plan:tree -- <STATE_CODE> <document_type>");
  process.exit(1);
}

try {
  console.log(renderTree(buildDocumentGraph(await loadDataPack(), state), document));
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
