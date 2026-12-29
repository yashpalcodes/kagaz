import { useTranslation } from "react-i18next";

export function Progress({ position, total }: { position: number; total: number }) {
  const { t } = useTranslation();
  const label = t("wizard.progress", { position, total });

  return (
    <div className="flex flex-col gap-2">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={position - 1}
        aria-valuetext={label}
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
      >
        <div className="h-full bg-brand" style={{ width: `${((position - 1) / total) * 100}%` }} />
      </div>
      <p className="text-sm text-slate-600">{label}</p>
    </div>
  );
}
