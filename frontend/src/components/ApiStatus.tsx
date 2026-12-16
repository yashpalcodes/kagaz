import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

export const API_BASE: string = import.meta.env.VITE_API_URL ?? "/api";

type Status = "checking" | "online" | "offline";

const DOT: Record<Status, string> = {
  checking: "bg-slate-400",
  online: "bg-green-600",
  offline: "bg-red-600",
};

export function ApiStatus() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_BASE}/health`, { signal: controller.signal })
      .then((res) => setStatus(res.ok ? "online" : "offline"))
      .catch(() => {
        if (!controller.signal.aborted) setStatus("offline");
      });
    return () => controller.abort();
  }, []);

  return (
    <p aria-live="polite" className="flex items-center gap-2 text-sm text-slate-600">
      <span aria-hidden="true" className={`inline-block h-3 w-3 rounded-full ${DOT[status]}`} />
      {t(`status.${status}`)}
    </p>
  );
}
