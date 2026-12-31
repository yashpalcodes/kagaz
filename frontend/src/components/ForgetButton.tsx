import { useState } from "react";
import { useTranslation } from "react-i18next";
import { dangerButton, secondaryButton } from "./ui";

/** Deletes everything saved on the device, after one confirmation. */
export function ForgetButton({ onForget }: { onForget: () => void | Promise<void> }) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="min-h-12 text-base font-semibold text-red-700 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        {t("saved.forget")}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={t("saved.forget")}
      className="flex flex-col gap-3 rounded-xl border border-red-300 bg-red-50 p-4"
    >
      <p role="alert" className="font-semibold">
        {t("saved.forgetConfirm")}
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void onForget();
          }}
          className={dangerButton}
        >
          {t("saved.forgetYes")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setAsking(false)}
          className={secondaryButton}
        >
          {t("saved.cancel")}
        </button>
      </div>
    </div>
  );
}
