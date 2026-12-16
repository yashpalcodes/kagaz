import { useTranslation } from "react-i18next";
import { ApiStatus } from "./components/ApiStatus";
import { LanguageSwitcher } from "./components/LanguageSwitcher";

export default function App() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white p-4">
        <h1 className="text-3xl font-bold text-brand">{t("app.name")}</h1>
        <LanguageSwitcher />
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 p-6">
        <p className="text-xl leading-relaxed">{t("app.tagline")}</p>
        <button
          type="button"
          disabled
          className="min-h-14 rounded-xl bg-brand px-6 text-lg font-semibold text-white disabled:opacity-60"
        >
          {t("home.start")}
        </button>
        <p className="text-slate-600">{t("home.comingSoon")}</p>
      </main>

      <footer className="flex flex-col gap-2 border-t border-slate-200 p-4">
        <p className="text-sm text-slate-600">{t("home.disclaimer")}</p>
        <ApiStatus />
      </footer>
    </div>
  );
}
