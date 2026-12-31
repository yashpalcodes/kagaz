import { useTranslation } from "react-i18next";
import type { DocumentInfo, PlanResponse, SchemeInfo } from "../api/types";
import { buildShareUrl, shareBase } from "../share/link";
import { documentText } from "../wizard/documentText";
import { groupByWave } from "../wizard/planView";
import { schemeText } from "../wizard/schemeText";
import { DocumentCard } from "./DocumentCard";
import { ShareBox } from "./ShareBox";
import { primaryButton, secondaryButton } from "./ui";
import { useFocusHeading } from "./useFocusHeading";

interface Props {
  plan: PlanResponse | null;
  /** A newer plan is being loaded. The previous one stays on screen. */
  busy: boolean;
  failed: boolean;
  stateCode: string;
  infos: ReadonlyMap<string, SchemeInfo> | null;
  docs: ReadonlyMap<string, DocumentInfo> | null;
  includePossible: boolean;
  /** Document types ticked as collected. */
  collected: readonly string[];
  onIncludePossible: (value: boolean) => void;
  onToggleOwned: (type: string) => void;
  onToggleCollected: (type: string) => void;
  onRetry: () => void;
  onBack: () => void;
}

export function PlanStep(props: Props) {
  const { plan, busy, failed, onRetry, onBack } = props;
  const { t } = useTranslation();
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
        <PlanBody {...props} plan={plan} />
      )}

      <div>
        <button type="button" onClick={onBack} className={secondaryButton}>
          {t("plan.back")}
        </button>
      </div>
    </section>
  );
}

function CollectedBar({ done, total }: { done: number; total: number }) {
  const { t } = useTranslation();
  const label = t("plan.progress", { done, total });

  return (
    <div className="flex flex-col gap-2">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={label}
        className="h-3 w-full overflow-hidden rounded-full bg-slate-200"
      >
        <div className="h-full bg-brand" style={{ width: `${(done / total) * 100}%` }} />
      </div>
      <p className="font-semibold text-slate-700">{label}</p>
    </div>
  );
}

interface BodyProps extends Props {
  plan: PlanResponse;
}

function PlanBody({
  plan,
  busy,
  stateCode,
  infos,
  docs,
  includePossible,
  collected,
  onIncludePossible,
  onToggleOwned,
  onToggleCollected,
}: BodyProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? "en";

  const steps = plan.plan.steps;
  const done = new Set(collected);
  const doneCount = steps.filter((s) => done.has(s.type)).length;
  const names = new Map(steps.map((s) => [s.type, s.name] as const));

  const schemeName = (id: string) =>
    schemeText(infos?.get(id), plan.schemeNames[id] ?? id, lang).name;
  const docName = (type: string) =>
    documentText(docs?.get(type), names.get(type) ?? type, "", lang).name;

  const shareUrl =
    steps.length > 0
      ? buildShareUrl(shareBase(), {
          state: stateCode,
          docs: steps.map((s) => ({ type: s.type, wave: s.wave })),
          lang,
        })
      : null;

  return (
    <>
      <p className="text-slate-600">{t("plan.intro")}</p>
      <p role="status" className="sr-only">
        {t("plan.summary", { count: steps.length })}
      </p>
      {busy && <p className="text-sm text-slate-600">{t("plan.updating")}</p>}

      {steps.length > 0 && <CollectedBar done={doneCount} total={steps.length} />}
      {steps.length > 0 && doneCount === steps.length && (
        <p className="rounded-xl bg-teal-50 p-4 font-semibold text-brand-dark">
          {t("plan.allDone")}
        </p>
      )}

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
              const waiting = step.waitsFor.filter((type) => !done.has(type));
              return (
                <DocumentCard
                  key={step.type}
                  order={step.order}
                  name={text.name}
                  description={text.description}
                  issuer={text.issuer}
                  neededFor={step.servedBy.map(schemeName)}
                  waiting={waiting.map(docName)}
                  canStart={step.waitsFor.length > 0 && waiting.length === 0}
                  validityMonths={step.validityMonths}
                  portalUrl={step.portalUrl}
                  verified={step.verified}
                  collected={done.has(step.type)}
                  onToggleCollected={() => onToggleCollected(step.type)}
                  onHadBefore={() => onToggleOwned(step.type)}
                />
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
                  <button
                    type="button"
                    onClick={() => onToggleOwned(d.type)}
                    aria-label={`${t("plan.undoOwned")}: ${name}`}
                    className={secondaryButton}
                  >
                    {t("plan.undoOwned")}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {shareUrl && <ShareBox url={shareUrl} />}
    </>
  );
}
