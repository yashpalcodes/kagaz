import type { Profile } from "../rules/evaluate";
import type { FieldDef } from "../rules/types";

export interface ProfileCheck {
  profile: Profile;
  errors: string[];
}

function problem(def: FieldDef, value: unknown): string | null {
  switch (def.type) {
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value)) return "expected a number";
      if (def.integer && !Number.isInteger(value)) return "expected a whole number";
      if (def.min !== undefined && value < def.min) return `must be at least ${def.min}`;
      if (def.max !== undefined && value > def.max) return `must be at most ${def.max}`;
      return null;
    case "boolean":
      return typeof value === "boolean" ? null : "expected true or false";
    case "enum":
      return typeof value === "string" && def.values?.includes(value)
        ? null
        : `must be one of: ${def.values?.join(", ")}`;
  }
}

/**
 * Checks a profile from a request against the field registry.
 * `null` means the question was not answered and is dropped. Unknown fields are rejected, so a
 * typo in a field name never silently turns into an unanswered question.
 */
export function validateProfile(
  input: unknown,
  fields: ReadonlyMap<string, FieldDef>,
): ProfileCheck {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { profile: {}, errors: ["profile: must be an object"] };
  }

  const profile: Record<string, string | number | boolean> = {};
  const errors: string[] = [];
  for (const [key, value] of Object.entries(input)) {
    const def = fields.get(key);
    if (!def) {
      errors.push(`profile.${key}: unknown field`);
      continue;
    }
    if (value === null) continue;
    const message = problem(def, value);
    if (message) errors.push(`profile.${key}: ${message}`);
    else profile[key] = value as string | number | boolean;
  }
  return { profile, errors };
}
