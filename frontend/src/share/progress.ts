export const SHARED_KEY = "shared";

export interface SharedProgress {
  /** The shared plan these ticks belong to (see shareKey). */
  key: string;
  collected: string[];
}

/** Reads the saved ticks of a shared plan. Anything unexpected is treated as nothing saved. */
export function parseSharedProgress(raw: unknown): SharedProgress | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const { key, collected } = raw as Record<string, unknown>;
  if (typeof key !== "string") return null;
  if (
    !Array.isArray(collected) ||
    collected.length > 100 ||
    !collected.every((x) => typeof x === "string")
  ) {
    return null;
  }
  return { key, collected };
}
