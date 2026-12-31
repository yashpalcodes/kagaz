import { useTranslation } from "react-i18next";
import type { DocumentInfo, PlanResponse, SchemeInfo } from "../api/types";
import { documentText } from "../wizard/documentText";
import { groupByWave } from "../wizard/planView";
import { schemeText } from "../wizard/schemeText";
import { primaryButton, secondaryButton } from "./ui";
import { useFocusHeading } from "./useFocusHeading";

interface Props {
  plan: PlanResponse | null;
  /** A newer plan is being loaded. The previous one stays on screen. */
  busy: boolean;
  failed: boolean;
  infos: ReadonlyMap<string, SchemeInfo> | null;
  docs: ReadonlyMap<string, DocumentInfo> | null;
  includePossible: boolean;
  onIncludePossible: (value: boolean) => void;
  onToggleOwned: (type: string) => void;
  onRetry: () => void;
  onBack: () => void;
}

export function PlanStep({
  plan,
  busy,
  failed,
  infos,
  docs,
  includePossible,
  onIncludePossible,
  onToggleOwned,
  onRetry,
  onBack,
}: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? "en";
  const heading = useFocusHeading("plan");

  return (
    <section aria-labelledby="plan-title" aria-busy={busy} className="flex flex-col gap-6">
      <h2 id="plan-title" ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">
        {t("plan.title")}
      </h2>

      {failed && (
        <div role="alert" className="flex flex-col gap-4">
          <p className="text-lg">{t("wizard.error")}</p>
          <div>
            <button type="button" onClick={onRetry} className={primaryButton}>
              {t("wizard.retry")}
            </button>
          </div>
        </div>
      )}

      {plan === null ? (
        !failed && <p role="status">{t("wizard.loading")}</p>
      ) : (
        <PlanBody
          plan={plan}
          busy={busy}
          lang={lang}
          infos={infos}
          docs={docs}
          includePossible={includePossible}
          onIncludePossible={onIncludePossible}
          onToggleOwned={onToggleOwned}
        />
      )}

      <div>
        <button type="button" onClick={onBack} className={secondaryButton}>
          {t("plan.back")}
        </button>
      </div>
    </section>
  );
}

interface BodyProps extends Pick<
  Props,
  "infos" | "docs" | "includePossible" | "onIncludePossible" | "onToggleOwned"
> {
  plan: PlanResponse;
  busy: boolean;
  lang: string;
}

function PlanBody({
  plan,
  busy,
  lang,
  infos,
  docs,
  includePossible,
  onIncludePossible,
  onToggleOwned,
}: BodyProps) {
  const { t } = useTranslation();

  const steps = plan.plan.steps;
  const names = new Map(steps.map((s) => [s.type, s.name] as const));
  const schemeName = (id: string) =>
    schemeText(infos?.get(id), plan.schemeNames[id] ?? id, lang).name;
  const docName = (type: string) =>
    documentText(docs?.get(type), names.get(type) ?? type, "", lang).name;

  const checkbox = (type: string, name: string, checked: boolean) => (
    <label className="flex min-h-12 items-center gap-3 font-semibold">
      <input
        type="checkbox"
        checked={checked}
        onChange={() => onToggleOwned(type)}
        aria-label={`${t("plan.haveIt")}: ${name}`}
        className="h-6 w-6 accent-teal-700"
      />
      <span>{t("plan.haveIt")}</span>
    </label>
  );

  return (
    <>
      <p className="text-slate-600">{t("plan.intro")}</p>
      <p role="status" className="sr-only">
        {t("plan.summary", { count: steps.length })}
      </p>
      {busy && <p className="text-sm text-slate-600">{t("plan.updating")}</p>}

      {plan.conflicts.map((c) => (
        <p
          key={c.schemes.join("|")}
          role="alert"
          className="rounded-xl border border-amber-400 bg-amber-50 p-4 font-semibold"
        >
          {t("plan.conflict", {
            first: schemeName(c.schemes[0]),
            second: schemeName(c.schemes[1]),
          })}
        </p>
      ))}

      {(plan.possible.length > 0 || includePossible) && (
        <label className="flex min-h-12 items-center gap-3 rounded-xl bg-slate-100 p-4">
          <input
            type="checkbox"
            checked={includePossible}
            onChange={(event) => onIncludePossible(event.target.checked)}
            className="h-6 w-6 accent-teal-700"
          />
          <span>{t("plan.includePossible", { count: plan.possible.length })}</span>
        </label>
      )}

      {steps.length === 0 && <p>{t("plan.empty")}</p>}

      {groupByWave(steps).map((group) => (
        <section
          key={group.wave}
          aria-labelledby={`wave-${group.wave}`}
          className="flex flex-col gap-4"
        >
          <h3 id={`wave-${group.wave}`} className="text-xl font-bold text-brand-dark">
            {t("plan.group", { number: group.wave })}:{" "}
            {group.wave === 1 ? t("plan.waveFirst") : t("plan.waveLater")}
          </h3>
          <ol start={group.steps[0]?.order} className="flex flex-col gap-4">
            {group.steps.map((step) => {
              const text = documentText(docs?.get(step.type), step.name, step.issuer, lang);
              return (
                <li
                  key={step.type}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand font-bold text-white"
                    >
                      {step.order}
                    </span>
                    <div>
                      <h4 className="text-xl font-bold">{text.name}</h4>
                      {text.description && <p className="text-slate-600">{text.description}</p>}
                    </div>
                  </div>

                  <p>
                    <strong>{t("plan.neededFor")}:</strong>{" "}
                    {step.servedBy.map(schemeName).join(", ")}
                  </p>
                  <p>
                    <strong>{t("plan.issuedBy")}:</strong> {text.issuer}
                  </p>
                  {step.waitsFor.length > 0 && (
                    <p>
                      <strong>{t("plan.waitsFor")}:</strong> {step.waitsFor.map(docName).join(", ")}
                    </p>
                  )}
                  {step.validityMonths !== undefined && (
                    <p>{t("plan.validity", { count: step.validityMonths })}</p>
                  )}
                  {step.portalUrl && (
                    <p>
                      <a
                        href={step.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-brand underline"
                      >
                        {t("plan.whereToApply")}
                      </a>
                    </p>
                  )}
                  {!step.verified && (
                    <p className="text-sm text-amber-800">{t("plan.unverified")}</p>
                  )}
                  {checkbox(step.type, text.name, false)}
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      {plan.plan.alreadyHave.length > 0 && (
        <section aria-labelledby="have-title" className="flex flex-col gap-3">
          <h3 id="have-title" className="text-xl font-bold">
            {t("plan.alreadyTitle")}
          </h3>
          <ul className="flex flex-col divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {plan.plan.alreadyHave.map((d) => {
              const name = documentText(docs?.get(d.type), d.name, "", lang).name;
              return (
                <li key={d.type} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <span className="text-lg font-semibold">{name}</span>
                  {checkbox(d.type, name, true)}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
