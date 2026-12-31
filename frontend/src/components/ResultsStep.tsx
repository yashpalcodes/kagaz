import { useTranslation } from "react-i18next";
import type { EligibilityResponse, FieldDef, SchemeInfo } from "../api/types";
import { schemeText } from "../wizard/schemeText";
import { ReasonList } from "./ReasonList";
import { SchemeCard } from "./SchemeCard";
import { primaryButton, secondaryButton } from "./ui";
import { useFocusHeading } from "./useFocusHeading";

interface Props {
  eligibility: EligibilityResponse;
  /** Scheme details. Null or empty when they could not be loaded. */
  infos: ReadonlyMap<string, SchemeInfo> | null;
  fields: ReadonlyMap<string, FieldDef>;
  stateLabel: string;
  onAnswerMore: (fields: string[]) => void;
  onViewPlan: () => void;
  onChangeAnswers: () => void;
}

export function ResultsStep({
  eligibility,
  infos,
  fields,
  stateLabel,
  onAnswerMore,
  onViewPlan,
  onChangeAnswers,
}: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? "en";
  const heading = useFocusHeading("results");

  const { eligible, possible, notEligible } = eligibility;
  const stillNeeded = [...new Set(possible.flatMap((s) => s.needs))];

  return (
    <section aria-labelledby="results-title" className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h2
          id="results-title"
          ref={heading}
          tabIndex={-1}
          className="text-2xl font-bold outline-none"
        >
          {t("results.title")}
        </h2>
        <p className="text-slate-600">{t("results.intro")}</p>
      </div>

      <section aria-labelledby="qualify-title" className="flex flex-col gap-4">
        <h3 id="qualify-title" className="text-xl font-bold text-brand-dark">
          {t("results.qualifyTitle", { count: eligible.length })}
        </h3>
        {eligible.length === 0 && <p>{t("results.qualifyEmpty")}</p>}
        {eligible.map((s) => (
          <SchemeCard
            key={s.id}
            result={s}
            info={infos?.get(s.id)}
            fields={fields}
            stateLabel={stateLabel}
            kind="eligible"
          />
        ))}
      </section>

      {possible.length > 0 && (
        <section aria-labelledby="possible-title" className="flex flex-col gap-4">
          <h3 id="possible-title" className="text-xl font-bold">
            {t("results.possibleTitle", { count: possible.length })}
          </h3>
          <p className="text-slate-600">{t("results.possibleIntro")}</p>
          {possible.map((s) => (
            <SchemeCard
              key={s.id}
              result={s}
              info={infos?.get(s.id)}
              fields={fields}
              stateLabel={stateLabel}
              kind="possible"
            />
          ))}
          <div>
            <button
              type="button"
              onClick={() => onAnswerMore(stillNeeded)}
              className={secondaryButton}
            >
              {t("results.answerMore")}
            </button>
          </div>
        </section>
      )}

      {notEligible.length > 0 && (
        <section aria-labelledby="not-title" className="flex flex-col gap-4">
          <h3 id="not-title" className="text-xl font-bold">
            {t("results.notTitle", { count: notEligible.length })}
          </h3>
          <p className="text-slate-600">{t("results.notIntro")}</p>
          <div className="flex flex-col divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {notEligible.map((s) => (
              <details key={s.id} className="p-4">
                <summary className="cursor-pointer text-lg font-semibold">
                  {schemeText(infos?.get(s.id), s.name, lang).name}
                </summary>
                <div className="flex flex-col gap-3 pt-3">
                  <p className="font-semibold">{t("results.whyNot")}</p>
                  <ReasonList reasons={s.reasons} fields={fields} />
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-col gap-4">
        <button type="button" onClick={onViewPlan} className={primaryButton}>
          {t("results.docsButton")}
        </button>
        <div>
          <button type="button" onClick={onChangeAnswers} className={secondaryButton}>
            {t("results.changeAnswers")}
          </button>
        </div>
      </div>
    </section>
  );
}
