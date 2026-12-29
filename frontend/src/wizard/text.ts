import type { FieldDef, Translations } from "../api/types";
import type { Answer } from "./flow";

/** Text in the chosen language, else English, else the fallback. */
export function localized(text: Translations | undefined, lang: string, fallback = ""): string {
  return text?.[lang] || text?.en || fallback;
}

export interface FormatContext {
  lang: string;
  yes: string;
  no: string;
  /** Translated name of a unit such as years, or undefined when it has no translation. */
  unitName: (unit: string) => string | undefined;
}

/** An answer as shown on the review screen. Digits stay Latin with Indian grouping in every language. */
export function formatAnswer(field: FieldDef, value: Answer, ctx: FormatContext): string {
  if (typeof value === "boolean") return value ? ctx.yes : ctx.no;
  if (typeof value === "string") return localized(field.options?.[value], ctx.lang, value);

  const number = value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  if (field.unit === "INR") return `₹${number}`;
  if (field.unit === "%") return `${number}%`;
  if (!field.unit) return number;
  return `${number} ${ctx.unitName(field.unit) ?? field.unit}`;
}
