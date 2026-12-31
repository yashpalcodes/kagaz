import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api, ApiFailure } from "../api/client";
import type { DocumentInfo, StateInfo } from "../api/types";
import { parseSharedProgress, SHARED_KEY } from "../share/progress";
import { shareKey, type SharedPlan } from "../share/link";
import type { KeyValueStore } from "../storage/store";
import { documentText } from "../wizard/documentText";
import { groupByWave, toggleItem } from "../wizard/planView";
import { DocumentCard } from "./DocumentCard";
import { primaryButton } from "./ui";
import { useFocusHeading } from "./useFocusHeading";

type Data =
  | { status: "loading" }
  | { status: "error" }
  | { status: "invalid" }
  | { status: "ready"; docs: Map<string, DocumentInfo>; state: StateInfo | null };

interface Props {
  /** The parsed link, or null when the link is not valid. */
  shared: SharedPlan | null;
  store: KeyValueStore;
  onMakeOwn: () => void;
}

/** A read-only list opened from a shared link. The ticks are saved on this device. */
export function SharedPlanView({ shared, store, onMakeOwn }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? "en";
  const heading = useFocusHeading("shared");

  const key = shared ? shareKey(shared) : null;
  const [data, setData] = useState<Data>(shared ? { status: "loading" } : { status: "invalid" });
  const [attempt, setAttempt] = useState(0);
  const [collected, setCollected] = useState<string[]>([]);
  const [restored, setRestored] = useState(false);

  // The sender's language, so the list opens in a language the receiver was meant to read.
  useEffect(() => {
    if (shared?.lang) void i18n.changeLanguage(shared.lang);
  }, [key]);

  useEffect(() => {
    if (!shared) return;
    const controller = new AbortController();
    setData({ status: "loading" });
    Promise.all([api.documents(shared.state, controller.signal), api.states(controller.signal)])
      .then(([documents, states]) =>
        setData({
          status: "ready",
          docs: new Map(documents.map((d) => [d.type, d] as const)),
          state: states.find((s) => s.code === shared.state) ?? null,
        }),
      )
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setData({ status: err instanceof ApiFailure && err.status === 400 ? "invalid" : "error" });
      });
    return () => controller.abort();
  }, [key, attempt]);

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    setRestored(false);
    void store.get(SHARED_KEY).then((raw) => {
      if (cancelled) return;
      const saved = parseSharedProgress(raw);
      setCollected(saved && saved.key === key ? saved.collected : []);
      setRestored(true);
    });
    return () => {
      cancelled = true;
    };
  }, [key, store]);

  useEffect(() => {
    if (key === null || !restored) return;
    void store.set(SHARED_KEY, { key, collected });
  }, [collected, restored, key, store]);

  const invalid = (
    <div className="flex flex-col gap-4">
      <p role="alert" className="text-lg font-semibold">
        {t("shared.invalid")}
      </p>
      <div>
        <button type="button" onClick={onMakeOwn} className={primaryButton}>
          {t("shared.makeOwn")}
        </button>
      </div>
    </div>
  );

  let body;
  if (shared === null || data.status === "invalid") {
    body = invalid;
  } else if (data.status === "loading") {
    body = <p role="status">{t("wizard.loading")}</p>;
  } else if (data.status === "error") {
    body = (
      <div role="alert" className="flex flex-col gap-4">
        <p className="text-lg">{t("wizard.error")}</p>
        <div>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className={primaryButton}>
            {t("wizard.retry")}
          </button>
        </div>
      </div>
    );
  } else {
    const known = shared.docs
      .filter((d) => data.docs.has(d.type))
      .map((d, i) => ({ ...d, order: i + 1 }));
    if (known.length === 0) {
      body = invalid;
    } else {
      const done = new Set(collected);
      body = (
        <>
          <p className="font-semibold">
            {t("shared.state", {
              state: data.state?.names?.[lang] || data.state?.name || shared.state,
            })}
          </p>
          <p className="text-slate-600">{t("shared.intro")}</p>

          <div className="flex flex-col gap-2">
            <div
              role="progressbar"
              aria-label={t("plan.progress", {
                done: known.filter((d) => done.has(d.type)).length,
                total: known.length,
              })}
              aria-valuemin={0}
              aria-valuemax={known.length}
              aria-valuenow={known.filter((d) => done.has(d.type)).length}
              className="h-3 w-full overflow-hidden rounded-full bg-slate-200"
            >
              <div
                className="h-full bg-brand"
                style={{
                  width: `${(known.filter((d) => done.has(d.type)).length / known.length) * 100}%`,
                }}
              />
            </div>
            <p className="font-semibold text-slate-700">
              {t("plan.progress", {
                done: known.filter((d) => done.has(d.type)).length,
                total: known.length,
              })}
            </p>
          </div>

          {groupByWave(known).map((group) => (
            <section
              key={group.wave}
              aria-labelledby={`shared-wave-${group.wave}`}
              className="flex flex-col gap-4"
            >
              <h3 id={`shared-wave-${group.wave}`} className="text-xl font-bold text-brand-dark">
                {t("plan.group", { number: group.wave })}:{" "}
                {group.wave === 1 ? t("plan.waveFirst") : t("plan.waveLater")}
              </h3>
              <ol start={group.steps[0]?.order} className="flex flex-col gap-4">
                {group.steps.map((step) => {
                  const info = data.docs.get(step.type);
                  const text = documentText(info, step.type, "", lang);
                  return (
                    <DocumentCard
                      key={step.type}
                      order={step.order}
                      name={text.name}
                      description={text.description}
                      issuer={text.issuer}
                      waiting={[]}
                      canStart={false}
                      validityMonths={info?.validityMonths ?? undefined}
                      portalUrl={info?.portalUrl ?? undefined}
                      verified={info?.verified ?? false}
                      collected={done.has(step.type)}
                      onToggleCollected={() => setCollected((list) => toggleItem(list, step.type))}
                    />
                  );
                })}
              </ol>
            </section>
          ))}

          <div>
            <button type="button" onClick={onMakeOwn} className={primaryButton}>
              {t("shared.makeOwn")}
            </button>
          </div>
        </>
      );
    }
  }

  return (
    <section aria-labelledby="shared-title" className="flex flex-col gap-6">
      <h2 id="shared-title" ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">
        {t("shared.title")}
      </h2>
      {body}
    </section>
  );
}
