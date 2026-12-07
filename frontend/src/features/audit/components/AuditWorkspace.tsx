import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useLanguage } from "@/i18n/useLanguage";
import { auditLabels } from "../i18n/auditLabels";
import {
  isAuditDenied,
  useAuditHistory,
  useAuditScope,
  useAuthorizationHistory,
} from "../hooks/useAuditReview";
import { isFinancialEntity, isFinancialEvent } from "../types/audit.types";
import type {
  AuditFilters as Filters,
  AuditMode,
  DecisionTarget,
} from "../types/audit.types";
import { formatAuditTime, labelFor } from "../utils/auditFormatting";
import { AuditFilters, auditButtonClass } from "./AuditFilters";
import { AuditPagination } from "./AuditPagination";
import { AuditEventMetadata } from "./AuditEventMetadata";
import { AuditSnapshotComparison } from "./AuditSnapshotComparison";
import { AuthorizationHistory } from "./AuthorizationHistory";

export function AuditWorkspace({ mode }: { mode: AuditMode }) {
  const { language } = useLanguage();
  const l = auditLabels[language];
  const { allowed, scope } = useAuditScope(mode);
  if (!allowed)
    return (
      <p
        role="alert"
        className="rounded-xl border border-border bg-white p-5 text-red-700"
      >
        {l.denied}
      </p>
    );
  return <AuditContent key={JSON.stringify([mode, ...scope])} mode={mode} />;
}

function AuditContent({ mode }: { mode: AuditMode }) {
  const { language, locale } = useLanguage();
  const l = auditLabels[language];
  const [filters, setFilters] = useState<Filters>({});
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showDecisions, setShowDecisions] = useState(false);
  const [decisionPage, setDecisionPage] = useState(1);
  const query = useAuditHistory(mode, {
    ...filters,
    page,
    page_size: mode === "general" ? 20 : 50,
  });
  const selected = query.isSuccess
    ? query.data.results.find((event) => event.id === selectedId)
    : undefined;
  const target: DecisionTarget | null =
    mode === "financial" &&
    showDecisions &&
    selected &&
    isFinancialEvent(selected) &&
    isFinancialEntity(selected.entity_type)
      ? { entity_type: selected.entity_type, entity_id: selected.entity_id }
      : null;
  const decisions = useAuthorizationHistory(target, decisionPage);
  const denied =
    isAuditDenied(query.error) ||
    (target !== null && isAuditDenied(decisions.error));
  function clearSelection() {
    setSelectedId(null);
    setShowDecisions(false);
    setDecisionPage(1);
  }
  function apply(next: Filters) {
    setFilters(next);
    setPage(1);
    clearSelection();
  }
  function select(id: string) {
    setSelectedId(id);
    setShowDecisions(false);
    setDecisionPage(1);
  }
  function changePage(next: number) {
    setPage(next);
    clearSelection();
  }
  const title = mode === "general" ? l.general : l.financial;
  return (
    <div className="min-w-0 space-y-6">
      <Link
        to={mode === "general" ? "/administration" : "/finance"}
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        {mode === "general" ? l.backGeneral : l.backFinancial}
      </Link>
      <header className="space-y-2 rounded-xl border border-border bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold text-primary">{title}</h1>
          <span className="rounded-full bg-sage px-3 py-1 text-xs font-medium text-primary">
            {l.readOnly}
          </span>
        </div>
        <p className="text-sm text-text-secondary">
          {mode === "general" ? l.generalDescription : l.financialDescription}
        </p>
      </header>
      {denied ? (
        <div className="space-y-3 rounded-xl border border-border bg-white p-5">
          <p role="alert" className="text-sm text-red-700">
            {l.denied}
          </p>
          <button
            type="button"
            className={auditButtonClass}
            disabled={query.isFetching}
            onClick={() => {
              clearSelection();
              void query.refetch();
            }}
          >
            {l.retry}
          </button>
        </div>
      ) : (
        <>
          <AuditFilters mode={mode} onApply={apply} />
          <section
            aria-label={l.results}
            className="min-w-0 space-y-4 rounded-xl border border-border bg-white p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-primary">
                {l.results}
              </h2>
              <button
                type="button"
                className={auditButtonClass}
                disabled={query.isFetching}
                onClick={() => void query.refetch()}
              >
                {l.refresh}
              </button>
            </div>
            {query.isError ? (
              <div className="space-y-2">
                <p role="alert" className="text-sm text-red-700">
                  {l.error}
                </p>
                <button
                  type="button"
                  className={auditButtonClass}
                  onClick={() => void query.refetch()}
                >
                  {l.retry}
                </button>
                {page > 1 && (
                  <button
                    type="button"
                    className={auditButtonClass}
                    onClick={() => changePage(1)}
                  >
                    {l.page} 1
                  </button>
                )}
              </div>
            ) : query.isPending ? (
              <output className="block text-sm text-text-secondary">
                {l.loading}
              </output>
            ) : (
              query.data && (
                <>
                  {query.data.results.length === 0 ? (
                    <p className="text-sm text-text-secondary">{l.empty}</p>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <table className="w-full min-w-[32rem] text-left text-sm">
                        <thead className="bg-sage text-primary">
                          <tr>
                            {[
                              l.action,
                              l.entity_type,
                              l.actor_id,
                              l.occurred_at,
                              l.event,
                            ].map((heading) => (
                              <th scope="col" className="p-3" key={heading}>
                                {heading}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {query.data.results.map((event) => (
                            <tr
                              key={event.id}
                              className="border-t border-border"
                            >
                              <td className="p-3 font-medium text-primary">
                                {labelFor(l.actions, event.action)}
                              </td>
                              <td className="p-3 break-words">
                                {labelFor(l.entities, event.entity_type)}
                              </td>
                              <td className="max-w-[12rem] break-all p-3 font-mono text-xs">
                                {event.actor_id ?? l.unavailable}
                              </td>
                              <td className="p-3 text-text-secondary">
                                {formatAuditTime(event.occurred_at, locale)}
                              </td>
                              <td className="p-3">
                                <button
                                  type="button"
                                  className={auditButtonClass}
                                  aria-expanded={selectedId === event.id}
                                  onClick={() =>
                                    selectedId === event.id
                                      ? clearSelection()
                                      : select(event.id)
                                  }
                                >
                                  {selectedId === event.id
                                    ? l.close
                                    : l.details}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <AuditPagination
                    page={page}
                    count={query.data.count}
                    next={query.data.next}
                    previous={query.data.previous}
                    busy={query.isFetching}
                    onPage={changePage}
                  />
                </>
              )
            )}
          </section>
          {selected && (
            <section
              aria-label={l.event}
              className="min-w-0 space-y-4 rounded-xl border border-border bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-primary">
                  {l.event}
                </h2>
                <button
                  type="button"
                  className={auditButtonClass}
                  onClick={clearSelection}
                >
                  {l.close}
                </button>
              </div>
              <AuditEventMetadata mode={mode} event={selected} />
              {mode === "financial" &&
                isFinancialEvent(selected) &&
                isFinancialEntity(selected.entity_type) && (
                  <>
                    <AuditSnapshotComparison
                      entity={selected.entity_type}
                      before={selected.before_data}
                      after={selected.after_data}
                    />
                    {!showDecisions && (
                      <button
                        type="button"
                        className={auditButtonClass}
                        onClick={() => {
                          setDecisionPage(1);
                          setShowDecisions(true);
                        }}
                      >
                        {l.showDecisions}
                      </button>
                    )}
                    {target && (
                      <AuthorizationHistory
                        query={decisions}
                        page={decisionPage}
                        onPage={setDecisionPage}
                      />
                    )}
                  </>
                )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
