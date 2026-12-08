import type { SchemeDef } from "../data/schemeTypes";

/** A scheme's document groups. A state scheme without its own list inherits its parent's. */
export function schemeDocuments(
  scheme: SchemeDef,
  byId: ReadonlyMap<string, SchemeDef>,
): string[][] {
  return (
    scheme.documents ?? (scheme.extends ? byId.get(scheme.extends)?.documents : undefined) ?? []
  );
}
