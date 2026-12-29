import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { FieldDef, Translations } from "./types";

export const DEFAULT_FIELDS_FILE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../data/profile_fields.json",
);

/** Loads the profile field registry that every rule is validated against. */
export async function loadProfileFields(
  file = DEFAULT_FIELDS_FILE,
): Promise<Map<string, FieldDef>> {
  const raw = JSON.parse(await readFile(file, "utf8")) as { fields: FieldDef[] };
  const fields = new Map<string, FieldDef>();
  for (const field of raw.fields) {
    if (fields.has(field.id)) throw new Error(`Duplicate profile field: ${field.id}`);
    if (field.type === "enum" && !field.values?.length) {
      throw new Error(`Enum field ${field.id} needs a non-empty values list`);
    }
    fields.set(field.id, field);
  }
  return fields;
}

/** Languages that field text may be written in. A typo in a language code is an error. */
export const TEXT_LANGUAGES = ["en", "kn", "hi"] as const;

const isTextLanguage = (code: string) => (TEXT_LANGUAGES as readonly string[]).includes(code);

/** Checks the question, hint and option text of profile fields. An empty list means all valid. */
export function validateProfileFields(fields: Iterable<FieldDef>): string[] {
  const errors: string[] = [];

  const checkText = (where: string, text: Translations | undefined, required: boolean) => {
    if (text === undefined) {
      if (required) errors.push(`${where}: text is required`);
      return;
    }
    if (typeof text !== "object" || text === null || Array.isArray(text)) {
      errors.push(`${where}: must map language codes to text`);
      return;
    }
    for (const [lang, value] of Object.entries(text)) {
      if (!isTextLanguage(lang)) errors.push(`${where}: unknown language "${lang}"`);
      else if (typeof value !== "string" || value.trim() === "") {
        errors.push(`${where}.${lang}: text must not be empty`);
      }
    }
    if (typeof text.en !== "string" || text.en.trim() === "")
      errors.push(`${where}: "en" text is required`);
  };

  for (const f of fields) {
    checkText(`${f.id}.question`, f.question, true);
    if (f.hint !== undefined) checkText(`${f.id}.hint`, f.hint, false);

    if (f.type === "enum") {
      const options = f.options ?? {};
      for (const value of f.values ?? [])
        checkText(`${f.id}.options.${value}`, options[value], true);
      for (const key of Object.keys(options)) {
        if (!f.values?.includes(key))
          errors.push(`${f.id}.options.${key}: not one of the field's values`);
      }
    } else if (f.options !== undefined) {
      errors.push(`${f.id}: options only apply to enum fields`);
    }

    if (f.integer !== undefined && (typeof f.integer !== "boolean" || f.type !== "number")) {
      errors.push(`${f.id}: integer must be true or false, and only applies to number fields`);
    }
  }
  return errors;
}

/** For each language other than English, the text keys that have no translation yet. */
export function missingTranslations(fields: Iterable<FieldDef>): Record<string, string[]> {
  const missing: Record<string, string[]> = {};
  for (const lang of TEXT_LANGUAGES) if (lang !== "en") missing[lang] = [];

  const check = (key: string, text: Translations | undefined) => {
    if (!text) return;
    for (const lang of Object.keys(missing)) if (!text[lang]) missing[lang].push(key);
  };
  for (const f of fields) {
    check(`${f.id}.question`, f.question);
    check(`${f.id}.hint`, f.hint);
    for (const [value, text] of Object.entries(f.options ?? {}))
      check(`${f.id}.options.${value}`, text);
  }
  return missing;
}
