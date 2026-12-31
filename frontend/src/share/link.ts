import { LANGUAGES } from "../i18n/languages";

export const SHARE_VERSION = "1";
export const MAX_SHARED_DOCS = 30;
const MAX_WAVE = 20;
const DOC = /^([a-z][a-z0-9_]*)\.(\d{1,2})$/;

export interface SharedDoc {
  type: string;
  wave: number;
}

/** What a shared link holds: a state and the documents in order. No answers, no schemes. */
export interface SharedPlan {
  state: string;
  docs: SharedDoc[];
  lang: string | null;
}

/** The page address without any fragment, which is where a shared link is attached. */
export function shareBase(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

/** The fragment stays in the browser: it is never sent to a server. */
export function buildShareUrl(base: string, plan: SharedPlan): string {
  const docs = plan.docs.map((d) => `${d.type}.${d.wave}`).join(",");
  const lang = plan.lang ? `&lang=${plan.lang}` : "";
  return `${base}#share=${SHARE_VERSION}&state=${plan.state}&docs=${docs}${lang}`;
}

/** Reads a shared link's fragment. Anything unexpected makes the whole link invalid. */
export function parseShareHash(hash: string): SharedPlan | null {
  const params = new Map<string, string>();
  for (const part of hash.replace(/^#/, "").split("&")) {
    const at = part.indexOf("=");
    if (at > 0 && !params.has(part.slice(0, at))) params.set(part.slice(0, at), part.slice(at + 1));
  }
  if (params.get("share") !== SHARE_VERSION) return null;

  const state = params.get("state") ?? "";
  if (!/^[A-Z]{2}$/.test(state)) return null;

  const raw = params.get("docs") ?? "";
  const parts = raw.split(",");
  if (raw === "" || parts.length > MAX_SHARED_DOCS) return null;

  const docs: SharedDoc[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const match = DOC.exec(part);
    if (!match) return null;
    const wave = Number(match[2]);
    if (wave < 1 || wave > MAX_WAVE || seen.has(match[1])) return null;
    seen.add(match[1]);
    docs.push({ type: match[1], wave });
  }

  const lang = params.get("lang") ?? "";
  return { state, docs, lang: LANGUAGES.some((l) => l.code === lang) ? lang : null };
}

/** Identifies a shared plan, so ticks saved for one link are not applied to another. */
export function shareKey(plan: SharedPlan): string {
  return `${plan.state}|${plan.docs.map((d) => `${d.type}.${d.wave}`).join(",")}`;
}
