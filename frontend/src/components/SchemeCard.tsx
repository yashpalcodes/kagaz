import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { FieldDef, SchemeInfo, SchemeResult } from "../api/types";
import { formatDate, schemeText } from "../wizard/schemeText";
import { localized } from "../wizard/text";
import { ReasonList } from "./ReasonList";

interface Props {
  result: SchemeResult;
  info?: SchemeInfo;
  fields: ReadonlyMap<string, FieldDef>;
  /** Name of the state, shown on state schemes. */
  stateLabel: string;
  kind: "eligible" | "possible";
}

export function SchemeCard({ result, info, fields, stateLabel, kind }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? "en";
  const titleId = useId();
  const text = schemeText(info, result.name, lang);
  const badge = result.level === "central" ? t("results.central") : stateLabel;

  return (
    <article
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h4 id={titleId} className="text-xl font-bold">
          {text.name}
        </h4>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">
          {badge}
        </span>
      </div>

      {text.summary && <p>{text.summary}</p>}
      {text.benefit && (
        <p>
          <strong>{t("results.benefit")}:</strong> {text.benefit}
        </p>
      )}

      {kind === "eligible" && result.reasons.length > 0 && (
        <details>
          <summary className="cursor-pointer font-semibold text-brand">
            {t("results.whyQualify")}
          </summary>
          <div className="pt-3">
            <ReasonList reasons={result.reasons} fields={fields} />
          </div>
        </details>
      )}

      {kind === "possible" && result.needs.length > 0 && (
        <div>
          <p className="font-semibold">{t("results.needsLabel")}</p>
          <ul className="list-disc pl-6">
            {result.needs.map((id) => (
              <li key={id}>{localized(fields.get(id)?.question, lang, id)}</li>
            ))}
          </ul>
        </div>
      )}

      {text.caveat && (
        <p className="text-sm text-slate-700">
          <strong>{t("results.note")}:</strong> {text.caveat}
        </p>
      )}

      {info && (
        <div className="flex flex-col gap-1 text-sm">
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <a
              href={info.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand underline"
            >
              {t("results.source")}
            </a>
            {info.applyPortal && (
              <a
                href={info.applyPortal}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand underline"
              >
                {t("results.apply")}
              </a>
            )}
          </div>
          <p className="text-slate-600">
            {t("results.checked", { date: formatDate(info.lastVerified, lang) })}
          </p>
        </div>
      )}
    </article>
  );
}
