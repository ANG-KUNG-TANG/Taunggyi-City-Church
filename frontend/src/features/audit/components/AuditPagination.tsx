import { useLanguage } from "@/i18n/useLanguage";
import { auditLabels } from "../i18n/auditLabels";
import { auditButtonClass } from "./AuditFilters";

export function AuditPagination({
  page,
  count,
  next,
  previous,
  busy,
  onPage,
}: {
  page: number;
  count: number;
  next: string | null;
  previous: string | null;
  busy: boolean;
  onPage: (page: number) => void;
}) {
  const { language, locale } = useLanguage();
  const l = auditLabels[language];
  const number = new Intl.NumberFormat(locale);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
      <button
        type="button"
        className={auditButtonClass}
        disabled={busy || !previous || page <= 1}
        onClick={() => onPage(Math.max(1, page - 1))}
      >
        {l.previous}
      </button>
      <p className="text-sm text-text-secondary">
        {l.page} {number.format(page)} · {l.count}: {number.format(count)}
      </p>
      <button
        type="button"
        className={auditButtonClass}
        disabled={busy || !next}
        onClick={() => onPage(page + 1)}
      >
        {l.next}
      </button>
    </div>
  );
}
