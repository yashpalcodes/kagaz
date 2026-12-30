import { readdir } from "node:fs/promises";
import path from "node:path";
import { DATA_DIR, listYaml, readYaml } from "./load";
import type { SchemeDef, SchemeText, ScopedScheme } from "./schemeTypes";

interface TextFile {
  text?: Record<string, Record<string, SchemeText>>;
}

/** Reads <root>/schemes and attaches the text from <root>/scheme_text. */
async function readScope(scope: string, root: string): Promise<ScopedScheme[]> {
  const out: ScopedScheme[] = [];
  for (const file of await listYaml(path.join(root, "schemes"))) {
    const doc = await readYaml<{ schemes?: SchemeDef[] }>(file);
    for (const scheme of doc?.schemes ?? []) out.push({ scope, scheme });
  }

  const byId = new Map(out.map(({ scheme }) => [scheme.id, scheme] as const));
  for (const file of await listYaml(path.join(root, "scheme_text"))) {
    const doc = await readYaml<TextFile>(file);
    for (const [id, text] of Object.entries(doc?.text ?? {})) {
      const scheme = byId.get(id);
      if (!scheme)
        throw new Error(`scheme_text for "${id}" in ${scope}: no such scheme in this folder`);
      scheme.text = text;
    }
  }
  return out;
}

/** Reads data/central and data/states/<CODE>, with each scheme's text attached. */
export async function loadSchemes(dataDir = DATA_DIR): Promise<ScopedScheme[]> {
  const stateRoot = path.join(dataDir, "states");
  const codes = (await readdir(stateRoot, { withFileTypes: true }))
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();

  const result = await readScope("central", path.join(dataDir, "central"));
  for (const code of codes) result.push(...(await readScope(code, path.join(stateRoot, code))));
  return result;
}
