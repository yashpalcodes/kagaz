import { useTranslation } from "react-i18next";

interface Props {
  order: number;
  name: string;
  description: string;
  issuer: string;
  /** Names of the schemes that need this document. Left out on a shared list. */
  neededFor?: string[];
  /** Names of documents that must be collected first and are not yet. */
  waiting: string[];
  /** True when everything this document waits for has been collected. */
  canStart: boolean;
  validityMonths?: number;
  portalUrl?: string;
  verified: boolean;
  collected: boolean;
  onToggleCollected: () => void;
  /** Marks the document as one the family had before. Left out on a shared list. */
  onHadBefore?: () => void;
}

export function DocumentCard({
  order,
  name,
  description,
  issuer,
  neededFor,
  waiting,
  canStart,
  validityMonths,
  portalUrl,
  verified,
  collected,
  onToggleCollected,
  onHadBefore,
}: Props) {
  const { t } = useTranslation();

  return (
    <li
      className={`flex flex-col gap-3 rounded-xl border p-5 ${
        collected ? "border-brand bg-teal-50" : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand font-bold text-white"
        >
          {order}
        </span>
        <div className="flex flex-col gap-1">
          <h4 className="text-xl font-bold">{name}</h4>
          {collected && (
            <span className="w-fit rounded-full bg-brand px-3 py-1 text-sm font-semibold text-white">
              {t("plan.collectedBadge")}
            </span>
          )}
          {description && <p className="text-slate-600">{description}</p>}
        </div>
      </div>

      {neededFor && neededFor.length > 0 && (
        <p>
          <strong>{t("plan.neededFor")}:</strong> {neededFor.join(", ")}
        </p>
      )}
      <p>
        <strong>{t("plan.issuedBy")}:</strong> {issuer}
      </p>
      {!collected && waiting.length > 0 && (
        <p>
          <strong>{t("plan.waitsFor")}:</strong> {waiting.join(", ")}
        </p>
      )}
      {!collected && canStart && (
        <p className="font-semibold text-brand-dark">{t("plan.canStart")}</p>
      )}
      {validityMonths !== undefined && <p>{t("plan.validity", { count: validityMonths })}</p>}
      {portalUrl && (
        <p>
          <a
            href={portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand underline"
          >
            {t("plan.whereToApply")}
          </a>
        </p>
      )}
      {!verified && <p className="text-sm text-amber-800">{t("plan.unverified")}</p>}

      <label className="flex min-h-12 items-center gap-3 font-semibold">
        <input
          type="checkbox"
          checked={collected}
          onChange={onToggleCollected}
          aria-label={`${t("plan.collected")}: ${name}`}
          className="h-6 w-6 accent-teal-700"
        />
        <span>{t("plan.collected")}</span>
      </label>

      {onHadBefore && !collected && (
        <div>
          <button
            type="button"
            onClick={onHadBefore}
            aria-label={`${t("plan.hadBefore")}: ${name}`}
            className="min-h-12 text-base font-semibold text-brand underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {t("plan.hadBefore")}
          </button>
        </div>
      )}
    </li>
  );
}
