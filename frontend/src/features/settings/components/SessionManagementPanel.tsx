import { useEffect, useRef, useState } from "react";
import { MonitorSmartphone } from "lucide-react";
import { getAccessToken, getAuthSessionVersion } from "@/auth/tokenStore";
import { useLanguage } from "@/i18n/useLanguage";
import { sessionLabels } from "@/features/settings/i18n/sessionLabels";
import {
  sessionService,
  type PersonalSession,
} from "@/features/settings/services/sessionService";

const buttonClass =
  "rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50";
type Target = { id: string | null };

export function SessionManagementPanel() {
  const version = getAuthSessionVersion();
  return <SessionPanel key={version} version={version} />;
}

function SessionPanel({ version }: { version: number }) {
  const { language, locale } = useLanguage();
  const l = sessionLabels[language];
  const [rows, setRows] = useState<PersonalSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [success, setSuccess] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);
  const latestRevision = useRef(0);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    if (!getAccessToken()) return () => controller.abort();
    const current = () =>
      !controller.signal.aborted &&
      latestRevision.current === revision &&
      getAuthSessionVersion() === version;
    void sessionService
      .list(version, controller.signal)
      .then((data) => {
        if (current()) {
          setRows(data);
          setLoadError(false);
        }
      })
      .catch(() => {
        if (current()) {
          setRows([]);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (current()) setLoading(false);
      });
    return () => controller.abort();
  }, [version, revision]);

  function reload() {
    setLoading(true);
    setLoadError(false);
    setActionError(false);
    setSuccess(false);
    setTarget(null);
    latestRevision.current += 1;
    setRevision(latestRevision.current);
  }
  async function confirm() {
    if (!target || inFlight.current || getAuthSessionVersion() !== version)
      return;
    inFlight.current = true;
    setPending(true);
    setActionError(false);
    setSuccess(false);
    const id = target.id;
    const current = () =>
      mounted.current && getAuthSessionVersion() === version;
    try {
      await sessionService.revoke(id, version);
      if (!current()) return;
      setRows((old) =>
        old.filter((row) => (id === null ? row.current : row.id !== id)),
      );
      setTarget(null);
      setSuccess(true);
      setLoading(true);
      latestRevision.current += 1;
      setRevision(latestRevision.current);
    } catch {
      if (current()) {
        setTarget(null);
        setActionError(true);
      }
    } finally {
      inFlight.current = false;
      if (current()) setPending(false);
    }
  }
  function date(value: string) {
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime())
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(parsed)
      : "—";
  }
  const hasOther = rows.some((row) => !row.current);
  return (
    <section
      aria-labelledby="personal-sessions-heading"
      className="w-full max-w-4xl min-w-0 space-y-3 rounded-xl border border-border bg-white p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2
            id="personal-sessions-heading"
            className="flex items-center gap-2 text-lg font-semibold text-text-primary"
          >
            <MonitorSmartphone size={20} aria-hidden="true" />
            {l.title}
          </h2>
          <p className="mt-2 text-sm text-text-secondary">{l.description}</p>
        </div>
        <button
          type="button"
          className={buttonClass}
          onClick={reload}
          disabled={loading || pending || Boolean(target)}
        >
          {l.refresh}
        </button>
      </div>
      {loading && (
        <output className="block text-sm text-text-secondary">
          {l.loading}
        </output>
      )}
      {loadError && (
        <div role="alert" className="text-sm text-danger">
          {l.loadError}
        </div>
      )}
      {actionError && (
        <div role="alert" className="text-sm text-danger">
          {l.error}
        </div>
      )}
      {success && (
        <output className="block text-sm text-primary">{l.success}</output>
      )}
      {!loading && !loadError && rows.length === 0 && (
        <p className="text-sm text-text-secondary">{l.empty}</p>
      )}
      <ul className="divide-y divide-border">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-start justify-between gap-3 py-3"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <p className="break-words text-sm font-medium text-text-primary">
                {[row.browser, row.operating_system]
                  .filter(Boolean)
                  .join(" · ") || l.unknown}
              </p>
              {row.current && (
                <p className="text-xs font-medium text-primary">{l.current}</p>
              )}
              <p className="text-xs text-text-secondary">
                {l.started}: {date(row.started_at)}
              </p>
              <p className="text-xs text-text-secondary">
                {l.issued}: {date(row.last_issued_at)}
              </p>
              <p className="text-xs text-text-secondary">
                {l.expires}: {date(row.expires_at)}
              </p>
            </div>
            {!row.current && (
              <button
                type="button"
                className={`${buttonClass} text-danger`}
                disabled={loading || pending || Boolean(target) || loadError}
                onClick={() => setTarget({ id: row.id })}
              >
                {l.signOut}
              </button>
            )}
          </li>
        ))}
      </ul>
      {hasOther && (
        <button
          type="button"
          className={`${buttonClass} text-danger`}
          disabled={loading || pending || Boolean(target) || loadError}
          onClick={() => setTarget({ id: null })}
        >
          {l.signOutOthers}
        </button>
      )}
      {target && (
        <div className="space-y-3 rounded-lg border border-border bg-sage/30 p-3">
          <p className="text-sm font-medium">
            {target.id === null ? l.confirmOthers : l.confirmOne}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`${buttonClass} text-danger`}
              disabled={pending}
              onClick={() => void confirm()}
            >
              {pending ? l.pending : l.confirm}
            </button>
            <button
              type="button"
              className={buttonClass}
              disabled={pending}
              onClick={() => setTarget(null)}
            >
              {l.cancel}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
