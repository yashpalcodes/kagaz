import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import type { FieldDef } from "../api/types";
import type { Answer } from "../wizard/flow";
import { parseNumber } from "../wizard/number";
import { localized } from "../wizard/text";
import { Progress } from "./Progress";
import { choiceButton, primaryButton, secondaryButton } from "./ui";
import { useFocusHeading } from "./useFocusHeading";

const TRANSLATED_UNITS = new Set(["years", "acres", "units"]);

interface Props {
  field: FieldDef;
  /** Current answer, or one that Back removed, shown as selected or typed in. */
  initial?: Answer;
  position: number;
  total: number;
  onAnswer: (value: Answer) => void;
  onSkip: () => void;
  onBack: () => void;
}

export function QuestionStep({ field, initial, position, total, onAnswer, onSkip, onBack }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? "en";
  const heading = useFocusHeading(field.id);

  const titleId = `question-${field.id}`;
  const hintId = `hint-${field.id}`;
  const hint = localized(field.hint, lang);

  const choices: { value: Answer; label: string }[] =
    field.type === "boolean"
      ? [
          { value: true, label: t("wizard.yes") },
          { value: false, label: t("wizard.no") },
        ]
      : field.type === "enum"
        ? (field.values ?? []).map((value) => ({
            value,
            label: localized(field.options?.[value], lang, value),
          }))
        : [];

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-5">
      <Progress position={position} total={total} />

      <h2 id={titleId} ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">
        {localized(field.question, lang, field.label)}
      </h2>
      {hint && (
        <p id={hintId} className="text-slate-600">
          {hint}
        </p>
      )}

      {field.type === "number" ? (
        <NumberAnswer
          field={field}
          initial={typeof initial === "number" ? initial : undefined}
          labelId={titleId}
          hintId={hint ? hintId : undefined}
          unitName={(unit) => (TRANSLATED_UNITS.has(unit) ? t(`wizard.units.${unit}`) : unit)}
          onSubmit={onAnswer}
        />
      ) : (
        <div
          role="group"
          aria-labelledby={titleId}
          aria-describedby={hint ? hintId : undefined}
          className="flex flex-col gap-3"
        >
          {choices.map((choice) => (
            <button
              key={String(choice.value)}
              type="button"
              aria-pressed={initial === choice.value}
              onClick={() => onAnswer(choice.value)}
              className={choiceButton(initial === choice.value)}
            >
              {choice.label}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap justify-between gap-3">
        <button type="button" onClick={onBack} className={secondaryButton}>
          {t("wizard.back")}
        </button>
        <button type="button" onClick={onSkip} className={secondaryButton}>
          {t("wizard.skip")}
        </button>
      </div>
    </section>
  );
}

interface NumberProps {
  field: FieldDef;
  initial?: number;
  labelId: string;
  hintId?: string;
  unitName: (unit: string) => string;
  onSubmit: (value: number) => void;
}

function NumberAnswer({ field, initial, labelId, hintId, unitName, onSubmit }: NumberProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(initial === undefined ? "" : String(initial));
  const [error, setError] = useState<string | null>(null);
  const errorId = `error-${field.id}`;

  const prefix = field.unit === "INR" ? "₹" : null;
  const suffix =
    field.unit && field.unit !== "INR" ? (field.unit === "%" ? "%" : unitName(field.unit)) : null;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = parseNumber(text, field);
    if (!parsed.ok) {
      setError(t(`wizard.errors.${parsed.error}`, { min: field.min, max: field.max }));
      return;
    }
    setError(null);
    onSubmit(parsed.value);
  };

  const describedBy = [hintId, error ? errorId : undefined].filter(Boolean).join(" ") || undefined;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        {prefix && (
          <span aria-hidden="true" className="text-xl font-semibold">
            {prefix}
          </span>
        )}
        <input
          type="text"
          inputMode={field.integer ? "numeric" : "decimal"}
          autoComplete="off"
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-labelledby={labelId}
          aria-describedby={describedBy}
          aria-invalid={error !== null}
          className="min-h-14 w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand aria-[invalid=true]:border-red-600"
        />
        {suffix && (
          <span aria-hidden="true" className="text-lg text-slate-700">
            {suffix}
          </span>
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" className="font-semibold text-red-700">
          {error}
        </p>
      )}
      <button type="submit" className={primaryButton}>
        {t("wizard.next")}
      </button>
    </form>
  );
}
