import { TEXT_LANGUAGES } from "../rules/fields";
import type { DataPack } from "./types";

const isLanguage = (code: string) => (TEXT_LANGUAGES as readonly string[]).includes(code);
const isMap = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const blank = (value: unknown) => typeof value !== "string" || value.trim() === "";

/** Checks the translated names, descriptions and issuer names of documents. */
export function validateDocumentText(pack: DataPack): string[] {
  const errors: string[] = [];

  const language = (where: string, lang: string): boolean => {
    if (lang === "en") {
      errors.push(`${where}: English is not needed here, it comes from the main fields`);
      return false;
    }
    if (!isLanguage(lang)) {
      errors.push(`${where}: unknown language "${lang}"`);
      return false;
    }
    return true;
  };

  for (const t of pack.types) {
    if (t.text === undefined) continue;
    const where = `type "${t.id}"`;
    if (!isMap(t.text)) {
      errors.push(`${where}: text must map language codes to name and description`);
      continue;
    }
    for (const [lang, entry] of Object.entries(t.text)) {
      if (!language(`${where} text.${lang}`, lang)) continue;
      if (!isMap(entry)) {
        errors.push(`${where}: text.${lang} must be a map`);
        continue;
      }
      for (const [key, value] of Object.entries(entry)) {
        if (key !== "name" && key !== "description")
          errors.push(`${where}: text.${lang}.${key} is not supported`);
        else if (blank(value)) errors.push(`${where}: text.${lang}.${key} must not be empty`);
      }
    }
  }

  const groups = [
    { scope: "central", variants: pack.central },
    ...pack.states.map((s) => ({ scope: s.dir, variants: s.variants })),
  ];
  for (const { scope, variants } of groups) {
    for (const v of variants) {
      if (v.issuer_text === undefined) continue;
      const where = `${scope}/${v.type}`;
      if (!isMap(v.issuer_text)) {
        errors.push(`${where}: issuer_text must map language codes to names`);
        continue;
      }
      for (const [lang, value] of Object.entries(v.issuer_text)) {
        if (!language(`${where} issuer_text.${lang}`, lang)) continue;
        if (blank(value)) errors.push(`${where}: issuer_text.${lang} must not be empty`);
      }
    }
  }
  return errors;
}

/** For each language other than English, the document text that is not translated yet. */
export function missingDocumentText(pack: DataPack): Record<string, string[]> {
  const missing: Record<string, string[]> = {};
  for (const lang of TEXT_LANGUAGES) if (lang !== "en") missing[lang] = [];

  for (const t of pack.types) {
    for (const lang of Object.keys(missing)) {
      if (!t.text?.[lang]?.name) missing[lang].push(`${t.id}.name`);
      if (t.description && !t.text?.[lang]?.description) missing[lang].push(`${t.id}.description`);
    }
  }
  const variants = [
    ...pack.central.map((v) => ({ scope: "central", v })),
    ...pack.states.flatMap((s) => s.variants.map((v) => ({ scope: s.dir, v }))),
  ];
  for (const { scope, v } of variants) {
    for (const lang of Object.keys(missing)) {
      if (!v.issuer_text?.[lang]) missing[lang].push(`${scope}/${v.type}.issuer`);
    }
  }
  return missing;
}
