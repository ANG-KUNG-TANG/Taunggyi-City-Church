import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { getAccessToken, getAuthSessionVersion } from "@/auth/tokenStore";
import { useLanguage } from "@/i18n/useLanguage";
import { securityHistoryLabels } from "@/features/settings/i18n/securityHistoryLabels";
import {
  eventKinds,
  securityHistoryService,
  type HistoryFilters,
  type SecurityHistory,
} from "@/features/settings/services/securityHistoryService";

const buttonClass =
  "rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50";
const selectClass =
  "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-primary";
export function SecurityHistoryPanel() {
  const version = getAuthSessionVersion();
  return <SecurityHistoryContent key={version} version={version} />;
}
function SecurityHistoryContent({ version }: { version: number }) {
  const { language, locale } = useLanguage();
  const l = securityHistoryLabels[language];
  const [filters, setFilters] = useState<HistoryFilters>({
    kind: "all",
    days: 30,
    page: 1,
  });
  const [result, setResult] = useState<SecurityHistory | null>(null);
  const [loading, setLoading] = useState(Boolean(getAccessToken()));
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    if (!getAccessToken()) return () => controller.abort();
    const current = () =>
      !controller.signal.aborted && getAuthSessionVersion() === version;
    void securityHistoryService
      .list(filters, version, controller.signal)
      .then((data) => {
        if (current()) {
          setResult(data);
          setError(false);
        }
      })
      .catch(() => {
        if (current()) {
          setResult(null);
          setError(true);
        }
      })
      .finally(() => {
        if (current()) setLoading(false);
      });
    return () => controller.abort();
  }, [filters, version]);
  function update(patch: Partial<HistoryFilters>) {
    setLoading(true);
    setError(false);
    setResult(null);
    setFilters((old) => ({ ...old, ...patch }));
  }
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  const number = (value: number) => new Intl.NumberFormat(locale).format(value);
  return (
    <section
      aria-labelledby="security-history-heading"
      className="w-full max-w-4xl min-w-0 space-y-3 rounded-xl border border-border bg-white p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2
            id="security-history-heading"
            className="flex items-center gap-2 text-lg font-semibold text-text-primary"
          >
            <ShieldCheck size={20} aria-hidden="true" />
            {l.title}
          </h2>
          <p className="mt-2 text-sm text-text-secondary">{l.description}</p>
        </div>
        <button
          type="button"
          className={buttonClass}
          disabled={loading || !getAccessToken()}
          onClick={() => update({ page: result?.page ?? filters.page })}
        >
          {l.refresh}
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-medium text-text-primary">
          {l.kind}
          <select
            className={selectClass}
            disabled={loading}
            value={filters.kind}
            onChange={(e) =>
              update({
                kind: e.target.value as HistoryFilters["kind"],
                page: 1,
              })
            }
          >
            <option value="all">{l.all}</option>
            {eventKinds.map((kind) => (
              <option key={kind} value={kind}>
                {l[kind]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm font-medium text-text-primary">
          {l.days}
          <select
            className={selectClass}
            disabled={loading}
            value={filters.days}
            onChange={(e) =>
              update({
                days: Number(e.target.value) as HistoryFilters["days"],
                page: 1,
              })
            }
          >
            <option value={7}>{l.week}</option>
            <option value={30}>{l.month}</option>
            <option value={90}>{l.quarter}</option>
          </select>
        </label>
      </div>
      {loading && (
        <output className="block text-sm text-text-secondary">
          {l.loading}
        </output>
      )}
      {error && (
        <div role="alert" className="text-sm text-danger">
          {l.error}
        </div>
      )}
      {result && result.events.length === 0 && (
        <p className="text-sm text-text-secondary">{l.empty}</p>
      )}
      {result && (
        <>
          <ul className="divide-y divide-border">
            {result.events.map((event) => {
              const signIn =
                event.kind === "login_success" ||
                event.kind === "login_failed" ||
                event.kind === "logout";
              const remote =
                event.kind === "session_revoked" ||
                event.kind === "other_sessions_revoked";
              return (
                <li key={event.id} className="space-y-1 py-3">
                  <p
                    className={`text-sm font-medium ${event.kind === "login_failed" ? "text-danger" : "text-text-primary"}`}
                  >
                    {l[event.kind]}
                  </p>
                  <p className="text-xs text-text-secondary">
                    {signIn
                      ? [event.browser, event.operating_system]
                          .filter(Boolean)
                          .join(" · ") || l.unknown
                      : l.account}
                  </p>
                  <p className="text-xs text-text-secondary">
                    {date(event.occurred_at)}
                  </p>
                  {event.kind === "login_failed" && (
                    <p className="text-xs text-text-secondary">
                      {l.attempts}: {number(event.count)}
                    </p>
                  )}
                  {remote && (
                    <p className="text-xs text-text-secondary">
                      {l.sessions}: {number(event.count)}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <p className="text-xs text-text-secondary">
              {l.total}: {number(result.total)} · {l.page} {number(result.page)}{" "}
              {l.of} {number(result.page_count)}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={buttonClass}
                disabled={result.page <= 1}
                onClick={() => update({ page: result.page - 1 })}
              >
                {l.previous}
              </button>
              <button
                type="button"
                className={buttonClass}
                disabled={result.page >= result.page_count}
                onClick={() => update({ page: result.page + 1 })}
              >
                {l.next}
              </button>
            </div>
          </div>
        </>
      )}
      <p className="text-xs text-text-secondary">{l.retention}</p>
    </section>
  );
}
