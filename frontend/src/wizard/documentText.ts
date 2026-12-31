import type { DocumentInfo } from "../api/types";

export interface DocumentTexts {
  name: string;
  description: string;
  issuer: string;
}

/** Each text in the chosen language, else English, else what the plan itself holds. */
export function documentText(
  info: DocumentInfo | undefined,
  fallbackName: string,
  fallbackIssuer: string,
  lang: string,
): DocumentTexts {
  return {
    name: info?.text?.[lang]?.name || info?.name || fallbackName,
    description: info?.text?.[lang]?.description || info?.description || "",
    issuer: info?.issuerText?.[lang] || info?.issuer || fallbackIssuer,
  };
}
