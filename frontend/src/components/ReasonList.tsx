import { useTranslation } from "react-i18next";
import type { FieldDef, Op, Reason } from "../api/types";
import { describeRequirement } from "../wizard/reasons";
import { formatAnswer, localized } from "../wizard/text";
import { useFormatContext } from "./useFormatContext";

interface Props {
  reasons: Reason[];
  fields: ReadonlyMap<string, FieldDef>;
}

/** The conditions behind a result: the question, the person's answer and what was needed. */
export function ReasonList({ reasons, fields }: Props) {
  const { t } = useTranslation();
  const ctx = useFormatContext();
  const phrase = (op: Op, value: string) => t(`results.ops.${op}`, { value });

  return (
    <ul className="flex flex-col gap-3">
      {reasons.map((reason, i) => {
        const field = fields.get(reason.field);
        if (!field) return null;
        return (
          <li key={`${reason.field}-${i}`}>
            <p className="text-sm text-slate-600">
              {localized(field.question, ctx.lang, field.label)}
            </p>
            <p>
              {t("results.yours")}: <strong>{formatAnswer(field, reason.actual, ctx)}</strong>
              {" · "}
              {t("results.needed")}:{" "}
              <strong>{describeRequirement(reason.op, reason.expected, field, ctx, phrase)}</strong>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
