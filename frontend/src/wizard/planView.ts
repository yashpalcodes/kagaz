export interface WaveGroup<T> {
  wave: number;
  steps: T[];
}

/** Splits plan steps into groups by wave, earliest first. Steps keep their order within a group. */
export function groupByWave<T extends { wave: number }>(steps: readonly T[]): WaveGroup<T>[] {
  const waves = [...new Set(steps.map((s) => s.wave))].sort((a, b) => a - b);
  return waves.map((wave) => ({ wave, steps: steps.filter((s) => s.wave === wave) }));
}

/** Adds the type to the list, or removes it when it is already there. */
export function toggleItem(list: readonly string[], item: string): string[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}
