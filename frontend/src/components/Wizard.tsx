import { useTranslation } from "react-i18next";
import type { SavedSession } from "../storage/session";
import type { KeyValueStore } from "../storage/store";
import { prefillFor } from "../wizard/flow";
import { useWizard } from "../wizard/useWizard";
import { ForgetButton } from "./ForgetButton";
import { PlanStep } from "./PlanStep";
import { QuestionStep } from "./QuestionStep";
import { ResultsStep } from "./ResultsStep";
import { ReviewStep } from "./ReviewStep";
import { StateStep } from "./StateStep";
import { primaryButton } from "./ui";

interface Props {
  store: KeyValueStore;
  /** A saved session to continue, or null for a new check. */
  resume: SavedSession | null;
  /** Back to the home screen. Saved data is kept. */
  onExit: () => void;
  /** Called after the saved data was deleted. */
  onForgotten: () => void;
}

export function Wizard({ store, resume, onExit, onForgotten }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? "en";
  const wizard = useWizard(store, resume);
  const { flow, catalog, screen, actions } = wizard;

  const failure = (
    <div role="alert" className="flex flex-col gap-4">
      <p className="text-lg">{t("wizard.error")}</p>
      <div>
        <button type="button" onClick={wizard.retry} className={primaryButton}>
          {t("wizard.retry")}
        </button>
      </div>
    </div>
  );

  let body;
  if (catalog.status === "error") {
    body = failure;
  } else if (catalog.status === "loading") {
    body = <p role="status">{t("wizard.loading")}</p>;
  } else if (screen.kind === "state") {
    body = <StateStep states={catalog.states} onChoose={actions.chooseState} onBack={onExit} />;
  } else if (screen.kind === "error") {
    body = failure;
  } else if (screen.kind === "loading") {
    body = <p role="status">{t("wizard.loading")}</p>;
  } else if (screen.kind === "review") {
    if (wizard.showResults && wizard.showPlan) {
      body = (
        <PlanStep
          plan={wizard.plan}
          busy={wizard.planBusy}
          failed={wizard.planFailed}
          stateCode={flow.stateCode ?? ""}
          infos={wizard.infos}
          docs={wizard.docs}
          includePossible={wizard.includePossible}
          collected={wizard.collected}
          onIncludePossible={actions.setIncludePossible}
          onToggleOwned={actions.toggleOwned}
          onToggleCollected={actions.toggleCollected}
          onRetry={wizard.retry}
          onBack={actions.closePlan}
        />
      );
    } else if (wizard.showResults && wizard.eligibility) {
      const state = catalog.states.find((s) => s.code === flow.stateCode);
      body = (
        <ResultsStep
          eligibility={wizard.eligibility}
          infos={wizard.infos}
          fields={catalog.fields}
          stateLabel={state?.names?.[lang] || state?.name || flow.stateCode || ""}
          onAnswerMore={actions.answerMore}
          onViewPlan={actions.viewPlan}
          onChangeAnswers={actions.changeAnswers}
        />
      );
    } else {
      body = (
        <ReviewStep
          flow={flow}
          fields={catalog.fields}
          counts={wizard.counts}
          onChange={actions.edit}
          onSubmit={actions.viewResults}
          onBack={actions.back}
        />
      );
    }
  } else {
    const field = catalog.fields.get(screen.field);
    body = field ? (
      <QuestionStep
        key={field.id}
        field={field}
        initial={prefillFor(flow, field.id)}
        position={screen.position}
        total={screen.total}
        onAnswer={(value) => actions.answer(field.id, value)}
        onSkip={() => actions.skip(field.id)}
        onBack={actions.back}
      />
    ) : (
      failure
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onExit}
          className="min-h-12 px-2 text-base font-semibold text-brand underline"
        >
          {t("wizard.home")}
        </button>
      </div>
      {body}
      {store.persistent && flow.stateCode !== null && (
        <div className="flex flex-col gap-2 border-t border-slate-200 pt-4">
          <p className="text-sm text-slate-600">{t("saved.note")}</p>
          <div>
            <ForgetButton
              onForget={async () => {
                await store.clear();
                onForgotten();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
