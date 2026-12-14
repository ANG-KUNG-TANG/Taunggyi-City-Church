import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useLanguage } from "@/i18n/useLanguage";

/* -------------------------------------------------------------------------- */
/* Dashboard section                                                          */
/* -------------------------------------------------------------------------- */

interface DashboardSectionProps<T> {
  title: string;
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}

export function DashboardSection<T>({
  title,
  query,
  children,
}: DashboardSectionProps<T>) {
  const { translations: t } = useLanguage();

  return (
    <section
      aria-label={title}
      className="tcc-pulse-section min-w-0 space-y-3 rounded-xl border border-border bg-white p-4"
    >
      <h2 className="text-lg font-semibold text-primary">{title}</h2>

      {query.isPending ? (
        <output className="block py-6 text-sm text-text-secondary">
          {t.common.loading}
        </output>
      ) : query.isError ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-red-700">
            {t.dashboard.loadError}
          </p>

          <button
            type="button"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
          >
            {t.settings.retry}
          </button>
        </div>
      ) : query.data === undefined ? (
        <p className="text-sm text-text-secondary">{t.dashboard.noData}</p>
      ) : (
        children(query.data)
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Dashboard statistic card                                                   */
/* -------------------------------------------------------------------------- */

interface DashboardStatProps {
  label: string;
  value: string;
}

export function DashboardStat({ label, value }: DashboardStatProps) {
  return (
    <div className="tcc-pulse-stat min-w-0 rounded-lg border border-border bg-white p-3">
      <dt className="text-sm font-medium text-text-secondary">{label}</dt>

      <dd className="mt-1 break-words text-2xl font-bold tabular-nums text-primary">
        {value}
      </dd>
    </div>
  );
}
