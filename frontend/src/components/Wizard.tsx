import { useTranslation } from "react-i18next";
import { prefillFor } from "../wizard/flow";
import { useWizard } from "../wizard/useWizard";
import { PlanStep } from "./PlanStep";
import { QuestionStep } from "./QuestionStep";
import { ResultsStep } from "./ResultsStep";
import { ReviewStep } from "./ReviewStep";
import { StateStep } from "./StateStep";
import { primaryButton } from "./ui";

export function Wizard({ onExit }: { onExit: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? "en";
  const wizard = useWizard();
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
          infos={wizard.infos}
          docs={wizard.docs}
          includePossible={wizard.includePossible}
          onIncludePossible={actions.setIncludePossible}
          onToggleOwned={actions.toggleOwned}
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
          className="text-sm font-semibold text-brand underline"
        >
          {t("wizard.startOver")}
        </button>
      </div>
      {body}
    </div>
  );
}
