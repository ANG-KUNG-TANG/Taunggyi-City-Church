import type { UseQueryResult } from "@tanstack/react-query";
import { useLanguage } from "@/i18n/useLanguage";
import type { DecisionResponse } from "../types/audit.types";
import { auditLabels } from "../i18n/auditLabels";
import { formatAuditTime, labelFor } from "../utils/auditFormatting";
import { auditButtonClass } from "./AuditFilters";
import { AuditPagination } from "./AuditPagination";

export function AuthorizationHistory({
  query,
  page,
  onPage,
}: {
  query: UseQueryResult<DecisionResponse>;
  page: number;
  onPage: (page: number) => void;
}) {
  const { language, locale } = useLanguage();
  const l = auditLabels[language];
  return (
    <section
      aria-label={l.decisions}
      className="min-w-0 space-y-3 rounded-lg border border-border p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-primary">{l.decisions}</h3>
        <button
          type="button"
          className={auditButtonClass}
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          {l.refreshDecisions}
        </button>
      </div>
      <p className="text-xs text-text-secondary">{l.decisionNote}</p>
      {query.isError ? (
        <p role="alert" className="text-sm text-red-700">
          {l.error}
        </p>
      ) : query.isPending ? (
        <output className="block text-sm text-text-secondary">
          {l.loading}
        </output>
      ) : (
        query.data && (
          <>
            {query.data.results.length === 0 ? (
              <p className="text-sm text-text-secondary">{l.noDecisions}</p>
            ) : (
              query.data.results.map((decision) => (
                <div
                  key={decision.id}
                  className="space-y-2 rounded-lg bg-ivory p-3"
                >
                  <p className="font-semibold text-primary">
                    {labelFor(l.actions, decision.decision)}
                  </p>
                  <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                    {[
                      [l.decisionId, decision.id],
                      [l.decided_by, decision.decided_by],
                      [
                        l.decided_at,
                        formatAuditTime(decision.decided_at, locale),
                      ],
                      [
                        l.correlation_id,
                        decision.correlation_id ?? l.notRecorded,
                      ],
                    ].map(([label, value]) => (
                      <div key={label} className="min-w-0">
                        <dt className="text-xs text-text-secondary">{label}</dt>
                        <dd className="break-all text-text-primary">{value}</dd>
                      </div>
                    ))}
                    <div className="min-w-0 sm:col-span-2">
                      <dt className="text-xs text-text-secondary">
                        {l.reason}
                      </dt>
                      <dd className="whitespace-pre-wrap break-words text-text-primary">
                        {decision.reason ?? l.explicitNull}
                      </dd>
                    </div>
                  </dl>
                </div>
              ))
            )}
            <AuditPagination
              page={page}
              count={query.data.count}
              next={query.data.next}
              previous={query.data.previous}
              busy={query.isFetching}
              onPage={onPage}
            />
          </>
        )
      )}
    </section>
  );
}
