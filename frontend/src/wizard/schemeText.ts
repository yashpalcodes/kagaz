import type { SchemeInfo } from "../api/types";

export interface SchemeTexts {
  name: string;
  summary: string;
  benefit: string;
  caveat: string;
}

/** Each text in the chosen language, else English, else what the scheme record itself holds. */
export function schemeText(
  info: SchemeInfo | undefined,
  fallbackName: string,
  lang: string,
): SchemeTexts {
  const text = info?.text ?? {};
  return {
    name: text[lang]?.name || info?.name || fallbackName,
    summary: text[lang]?.summary || text.en?.summary || "",
    benefit: text[lang]?.benefit || info?.benefit || "",
    caveat: text[lang]?.caveat || text.en?.caveat || "",
  };
}

/** A date such as 2026-11-28 as "28 Nov 2026", with Latin digits in every language. */
export function formatDate(iso: string, lang: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(`${lang}-IN-u-nu-latn`, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}
