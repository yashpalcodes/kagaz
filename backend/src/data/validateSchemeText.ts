import { TEXT_LANGUAGES } from "../rules/fields";
import type { ScopedScheme } from "./schemeTypes";

const KEYS = ["name", "summary", "benefit", "caveat"];
const ENGLISH_KEYS = ["summary", "caveat"];

const isLanguage = (code: string) => (TEXT_LANGUAGES as readonly string[]).includes(code);

/** Checks the text of every scheme. Every scheme needs at least an English summary. */
export function validateSchemeText(items: readonly ScopedScheme[]): string[] {
  const errors: string[] = [];

  for (const { scheme: s } of items) {
    const fail = (message: string) => errors.push(`${s.id}: ${message}`);
    const text = s.text;
    if (typeof text !== "object" || text === null || Array.isArray(text)) {
      fail("text is required (at least an English summary)");
      continue;
    }

    for (const [lang, entry] of Object.entries(text)) {
      if (!isLanguage(lang)) {
        fail(`text has unknown language "${lang}"`);
        continue;
      }
      if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
        fail(`text.${lang} must be a map`);
        continue;
      }
      const allowed = lang === "en" ? ENGLISH_KEYS : KEYS;
      for (const [key, value] of Object.entries(entry)) {
        if (!allowed.includes(key)) {
          fail(
            `text.${lang}.${key} is not supported` +
              (lang === "en" ? " (the English name and benefit come from the scheme itself)" : ""),
          );
        } else if (typeof value !== "string" || value.trim() === "") {
          fail(`text.${lang}.${key} must not be empty`);
        }
      }
    }

    const summary = text.en?.summary;
    if (typeof summary !== "string" || summary.trim() === "") fail("text.en.summary is required");
  }
  return errors;
}

/** For each language other than English, the scheme text keys that are not translated yet. */
export function missingSchemeText(items: readonly ScopedScheme[]): Record<string, string[]> {
  const byId = new Map(items.map(({ scheme }) => [scheme.id, scheme] as const));
  const missing: Record<string, string[]> = {};
  for (const lang of TEXT_LANGUAGES) if (lang !== "en") missing[lang] = [];

  for (const { scheme: s } of items) {
    const benefit =
      s.benefit_summary ?? (s.extends ? byId.get(s.extends)?.benefit_summary : undefined);
    const wanted = [
      "name",
      "summary",
      ...(benefit ? ["benefit"] : []),
      ...(s.text?.en?.caveat ? ["caveat"] : []),
    ];
    for (const lang of Object.keys(missing)) {
      const entry = s.text?.[lang] as Record<string, string | undefined> | undefined;
      for (const key of wanted) if (!entry?.[key]) missing[lang].push(`${s.id}.${key}`);
    }
  }
  return missing;
}
