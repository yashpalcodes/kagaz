import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { primaryButton, secondaryButton } from "./ui";

/** The share link, with a Share button where the phone supports it and a Copy button everywhere. */
export function ShareBox({ url }: { url: string }) {
  const { t } = useTranslation();
  const inputId = useId();
  const [message, setMessage] = useState<string | null>(null);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const share = async () => {
    try {
      await navigator.share({ title: t("app.name"), text: t("share.message"), url });
      setMessage(null);
    } catch (err) {
      // Closing the share sheet is not an error.
      if ((err as { name?: string } | null)?.name !== "AbortError")
        setMessage(t("share.copyFailed"));
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setMessage(t("share.copied"));
    } catch {
      setMessage(t("share.copyFailed"));
    }
  };

  return (
    <section
      aria-labelledby={`${inputId}-title`}
      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5"
    >
      <h3 id={`${inputId}-title`} className="text-xl font-bold">
        {t("share.title")}
      </h3>
      <p className="text-slate-600">{t("share.intro")}</p>

      <label htmlFor={inputId} className="font-semibold">
        {t("share.linkLabel")}
      </label>
      <input
        id={inputId}
        type="text"
        readOnly
        value={url}
        onFocus={(event) => event.currentTarget.select()}
        className="min-h-12 w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      />

      <div className="flex flex-wrap gap-3">
        {canShare && (
          <button type="button" onClick={() => void share()} className={primaryButton}>
            {t("share.share")}
          </button>
        )}
        <button
          type="button"
          onClick={() => void copy()}
          className={canShare ? secondaryButton : primaryButton}
        >
          {t("share.copy")}
        </button>
      </div>
      <p role="status" className="min-h-6 font-semibold text-brand-dark">
        {message}
      </p>
    </section>
  );
}
