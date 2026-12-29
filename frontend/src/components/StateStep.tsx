import { useTranslation } from "react-i18next";
import type { StateInfo } from "../api/types";
import { choiceButton, secondaryButton } from "./ui";
import { useFocusHeading } from "./useFocusHeading";

interface Props {
  states: StateInfo[];
  onChoose: (code: string) => void;
  onBack: () => void;
}

export function StateStep({ states, onChoose, onBack }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? "en";
  const heading = useFocusHeading("state");

  return (
    <section aria-labelledby="state-title" className="flex flex-col gap-5">
      <h2 id="state-title" ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">
        {t("wizard.stateTitle")}
      </h2>
      <p className="text-slate-600">{t("wizard.stateHelp")}</p>

      <div className="flex flex-col gap-3">
        {states.map((state) => (
          <button
            key={state.code}
            type="button"
            onClick={() => onChoose(state.code)}
            className={choiceButton(false)}
          >
            <span className="block">{state.names?.[lang] || state.name}</span>
            <span className="block text-base font-normal text-slate-600">
              {t("wizard.schemeCount", { count: state.schemeCount })}
            </span>
          </button>
        ))}
      </div>

      <div>
        <button type="button" onClick={onBack} className={secondaryButton}>
          {t("wizard.back")}
        </button>
      </div>
    </section>
  );
}
