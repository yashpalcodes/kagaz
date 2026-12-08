import { readFile } from "node:fs/promises";
import { loadDataPack } from "../data/load";
import { loadSchemes } from "../data/loadSchemes";
import { buildDocumentGraph } from "../planner/build";
import { loadProfileFields } from "../rules/fields";
import { recommend } from "./recommend";
import { renderRecommendation } from "./renderRecommendation";

const args = process.argv.slice(2);
const [state, file] = args;
const haveAt = args.indexOf("--have");
const owned = haveAt >= 0 && args[haveAt + 1] ? args[haveAt + 1].split(",") : [];
const includePossible = args.includes("--possible");

if (!state || !file || file.startsWith("--")) {
  console.error(
    "Usage: npm run recommend -- <STATE_CODE> <profile.json> [--have doc1,doc2] [--possible]",
  );
  process.exit(1);
}

try {
  const profile = JSON.parse(await readFile(file, "utf8")) as Record<
    string,
    string | number | boolean
  >;
  const [pack, loaded, fields] = await Promise.all([
    loadDataPack(),
    loadSchemes(),
    loadProfileFields(),
  ]);
  const graph = buildDocumentGraph(pack, state);
  const schemes = loaded.map((s) => s.scheme);
  console.log(
    renderRecommendation(
      recommend(schemes, profile, state, fields, graph, { owned, includePossible }),
    ),
  );
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
