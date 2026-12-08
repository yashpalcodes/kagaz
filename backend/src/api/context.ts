import path from "node:path";
import { DATA_DIR } from "../data/load";
import { loadAndValidate } from "../data/loadAll";
import type { SchemeDef } from "../data/schemeTypes";
import type { DataPack } from "../data/types";
import { buildDocumentGraph } from "../planner/build";
import type { DocumentGraph } from "../planner/graph";
import { loadProfileFields } from "../rules/fields";
import type { FieldDef } from "../rules/types";

/** Everything the API needs in memory. Built once at startup. */
export interface AppContext {
  pack: DataPack;
  schemes: SchemeDef[];
  fields: Map<string, FieldDef>;
  /** Document graph per state code. */
  graphs: Map<string, DocumentGraph>;
}

/** Loads and validates all data files, and fails with the full list of problems if any exist. */
export async function loadContext(dataDir = DATA_DIR): Promise<AppContext> {
  const { pack, schemes, errors } = await loadAndValidate(dataDir);
  if (errors.length > 0) {
    throw new Error(`Data validation failed:\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  }
  const fields = await loadProfileFields(path.join(dataDir, "profile_fields.json"));
  const graphs = new Map(
    pack.states.map((s) => [s.meta.code, buildDocumentGraph(pack, s.meta.code)] as const),
  );
  return { pack, schemes: schemes.map((s) => s.scheme), fields, graphs };
}
