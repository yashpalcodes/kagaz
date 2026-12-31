import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiStatus } from "./components/ApiStatus";
import { ForgetButton } from "./components/ForgetButton";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { SharedPlanView } from "./components/SharedPlanView";
import { Wizard } from "./components/Wizard";
import { primaryButton, secondaryButton } from "./components/ui";
import { parseShareHash } from "./share/link";
import { parseSession, SESSION_KEY, type SavedSession } from "./storage/session";
import { defaultStore, type KeyValueStore } from "./storage/store";
import { useHash } from "./useHash";

export default function App({ store = defaultStore }: { store?: KeyValueStore }) {
  const { t } = useTranslation();
  const [hash, clearHash] = useHash();
  const [started, setStarted] = useState(false);
  const [resume, setResume] = useState<SavedSession | null>(null);
  const [saved, setSaved] = useState<SavedSession | null>(null);

  // Whenever the home screen is shown, look for a check saved on this device.
  useEffect(() => {
    if (started) return;
    let cancelled = false;
    void store.get(SESSION_KEY).then((raw) => {
      if (!cancelled) setSaved(parseSession(raw));
    });
    return () => {
      cancelled = true;
    };
  }, [started, store]);

  const isSharedLink = hash.startsWith("#share=");

  let content;
  if (isSharedLink) {
    content = (
      <SharedPlanView
        shared={parseShareHash(hash)}
        store={store}
        onMakeOwn={() => {
          clearHash();
          setStarted(false);
        }}
      />
    );
  } else if (started) {
    content = (
      <Wizard
        store={store}
        resume={resume}
        onExit={() => setStarted(false)}
        onForgotten={() => {
          setSaved(null);
          setStarted(false);
        }}
      />
    );
  } else {
    content = (
      <>
        <p className="text-xl leading-relaxed">{t("app.tagline")}</p>
        {saved ? (
          <div className="flex flex-col gap-4">
            <p className="font-semibold">{t("saved.found")}</p>
            <button
              type="button"
              onClick={() => {
                setResume(saved);
                setStarted(true);
              }}
              className={primaryButton}
            >
              {t("saved.continue")}
            </button>
            <button
              type="button"
              onClick={() => {
                setResume(null);
                setStarted(true);
              }}
              className={secondaryButton}
            >
              {t("saved.startNew")}
            </button>
            <div>
              <ForgetButton
                onForget={async () => {
                  await store.clear();
                  setSaved(null);
                }}
              />
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setResume(null);
              setStarted(true);
            }}
            className={primaryButton}
          >
            {t("home.start")}
          </button>
        )}
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white p-4">
        <h1 className="text-3xl font-bold text-brand">{t("app.name")}</h1>
        <LanguageSwitcher />
      </header>

      <main
        className={`mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-6 ${
          started || isSharedLink ? "" : "justify-center"
        }`}
      >
        {content}
      </main>

      <footer className="flex flex-col gap-2 border-t border-slate-200 p-4">
        <p className="text-sm text-slate-600">{t("home.disclaimer")}</p>
        <ApiStatus />
      </footer>
    </div>
  );
}
