import { useTranslation } from "react-i18next";
import type { FieldDef } from "../api/types";
import type { FlowState } from "../wizard/flow";
import { formatAnswer, localized } from "../wizard/text";
import type { Counts } from "../wizard/useWizard";
import { primaryButton, secondaryButton } from "./ui";
import { useFocusHeading } from "./useFocusHeading";

const TRANSLATED_UNITS = new Set(["years", "acres", "units"]);

interface Props {
  flow: FlowState;
  fields: ReadonlyMap<string, FieldDef>;
  counts: Counts | null;
  onChange: (field: string) => void;
  onBack: () => void;
}

export function ReviewStep({ flow, fields, counts, onChange, onBack }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? "en";
  const heading = useFocusHeading("review");

  const context = {
    lang,
    yes: t("wizard.yes"),
    no: t("wizard.no"),
    unitName: (unit: string) =>
      TRANSLATED_UNITS.has(unit) ? t(`wizard.units.${unit}`) : undefined,
  };

  const rows = flow.history.flatMap((id) => {
    const field = fields.get(id);
    if (!field) return [];
    const value = flow.answers[id];
    return [
      {
        id,
        question: localized(field.question, lang, field.label),
        answer: value === undefined ? t("review.skipped") : formatAnswer(field, value, context),
        skipped: value === undefined,
      },
    ];
  });

  return (
    <section aria-labelledby="review-title" className="flex flex-col gap-5">
      <h2 id="review-title" ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">
        {t("review.title")}
      </h2>
      <p className="text-slate-600">{t("review.intro")}</p>

      {counts && (
        <p className="rounded-xl bg-teal-50 p-4 font-semibold text-brand-dark">
          {t("review.summary", { eligible: counts.eligible, possible: counts.possible })}
        </p>
      )}

      {rows.length === 0 ? (
        <p>{t("review.empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm text-slate-600">{row.question}</p>
                <p className={`text-lg font-semibold ${row.skipped ? "text-slate-500" : ""}`}>
                  {row.answer}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onChange(row.id)}
                aria-label={`${t("review.change")}: ${row.question}`}
                className={secondaryButton}
              >
                {t("review.change")}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2">
        <button type="button" disabled className={primaryButton}>
          {t("review.submit")}
        </button>
        <p className="text-sm text-slate-600">{t("review.submitSoon")}</p>
      </div>

      <div>
        <button type="button" onClick={onBack} className={secondaryButton}>
          {t("wizard.back")}
        </button>
      </div>
    </section>
  );
}
