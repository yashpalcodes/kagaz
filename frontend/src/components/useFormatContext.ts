import { useTranslation } from "react-i18next";
import type { FormatContext } from "../wizard/text";

const TRANSLATED_UNITS = new Set(["years", "acres", "units"]);

/** What formatAnswer needs to show answers in the interface language. */
export function useFormatContext(): FormatContext {
  const { t, i18n } = useTranslation();
  return {
    lang: i18n.resolvedLanguage ?? "en",
    yes: t("wizard.yes"),
    no: t("wizard.no"),
    unitName: (unit) => (TRANSLATED_UNITS.has(unit) ? t(`wizard.units.${unit}`) : undefined),
  };
}
