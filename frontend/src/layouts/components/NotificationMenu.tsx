import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { Link } from "react-router-dom";
import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { useAuth } from "@/auth/hooks/useAuth";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { useLanguage } from "@/i18n/useLanguage";
import { hasRole, ROLE_ACCESS } from "@/permissions/roleAccess";
import { useWorkspacePreferenceState } from "@/features/settings/hooks/WorkspacePreferenceContext";
import { workspacePreferenceLabels } from "@/features/settings/i18n/workspacePreferenceLabels";
import type { WorkspacePreferences } from "@/features/settings/services/workspacePreferenceService";
import type { ContentItem } from "@/features/activities/types/content.types";
import type { GeneralAuditResponse } from "@/features/administration/types/administration.types";
import type { AxiosRequestConfig } from "axios";

export function NotificationMenu() {
  const state = useWorkspacePreferenceState();
  const { user } = useAuth();
  const { language } = useLanguage();
  const l = workspacePreferenceLabels[language];
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      setOpen(false);
      document.getElementById("tcc-updates-trigger")?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);
  if (!state?.ready || !user) return null;
  return (
    <div className="tcc-updates relative shrink-0">
      <button
        id="tcc-updates-trigger"
        type="button"
        aria-expanded={open}
        aria-label={l.updates}
        aria-controls={open ? "tcc-updates-panel" : undefined}
        onClick={() => setOpen((old) => !old)}
        className="rounded-lg border border-border bg-white p-2 text-primary"
      >
        <Bell size={20} aria-hidden="true" />
      </button>
      {open && (
        <section
          id="tcc-updates-panel"
          aria-label={l.updates}
          className="tcc-updates-panel absolute right-0 top-full z-40 mt-2 rounded-xl border border-border bg-white p-3 text-text-primary shadow-lg"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-semibold">{l.updates}</h2>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                document.getElementById("tcc-updates-trigger")?.focus();
              }}
              className="text-xs text-primary underline"
            >
              {l.close}
            </button>
          </div>
          <Updates
            accountId={user.id}
            preferences={state.values}
            admin={hasRole(user, ROLE_ACCESS.administration)}
            close={() => setOpen(false)}
          />
        </section>
      )}
    </div>
  );
}

function Updates({
  accountId,
  preferences,
  admin,
  close,
}: {
  accountId: string;
  preferences: WorkspacePreferences;
  admin: boolean;
  close: () => void;
}) {
  const { language, locale } = useLanguage();
  const l = workspacePreferenceLabels[language];
  const version = getAuthSessionVersion();
  const key = ["account-updates", accountId, version];
  const config = (
    signal: AbortSignal,
  ): AxiosRequestConfig & { expectedAuthSessionVersion: number } => ({
    signal,
    expectedAuthSessionVersion: version,
  });
  const announcements = useQuery({
    queryKey: [...key, "announcements"],
    enabled: preferences.notify_announcements,
    retry: false,
    queryFn: async ({ signal }) =>
      (
        await apiClient.get<{ results: ContentItem[] }>(
          API_ENDPOINTS.announcements.publicList,
          config(signal),
        )
      ).data.results,
  });
  const activities = useQuery({
    queryKey: [...key, "activities"],
    enabled: preferences.notify_activities,
    retry: false,
    queryFn: async ({ signal }) =>
      (
        await apiClient.get<ContentItem[]>(
          API_ENDPOINTS.activities.publicList,
          config(signal),
        )
      ).data,
  });
  const auditEnabled = admin && preferences.notify_administration;
  const audit = useQuery({
    queryKey: [...key, "administration"],
    enabled: auditEnabled,
    retry: false,
    queryFn: async ({ signal }) =>
      (
        await apiClient.get<GeneralAuditResponse>(
          API_ENDPOINTS.administration.auditLogs,
          { ...config(signal), params: { page: 1, page_size: 10 } },
        )
      ).data,
  });
  const [cutoff, setCutoff] = useState(
    () => Date.now() - 7 * 24 * 60 * 60 * 1000,
  );
  const recent = (items: ContentItem[] | undefined) =>
    (items ?? [])
      .filter(
        (item) =>
          item.status === "PUBLISHED" &&
          item.published_at &&
          Date.parse(item.published_at) >= cutoff,
      )
      .sort(
        (a, b) =>
          Date.parse(b.published_at ?? "") - Date.parse(a.published_at ?? ""),
      )
      .slice(0, 5);
  const items = [
    ...(preferences.notify_announcements
      ? recent(announcements.data).map((item) => ({
          item,
          path: "/public/announcements",
          label: l.announcement,
        }))
      : []),
    ...(preferences.notify_activities
      ? recent(activities.data).map((item) => ({
          item,
          path: "/public/activities",
          label: l.activity,
        }))
      : []),
  ];
  const auditCount = auditEnabled
    ? (audit.data?.results ?? []).filter(
        (event) => Date.parse(event.occurred_at) >= cutoff,
      ).length
    : 0;
  const loading =
    (preferences.notify_announcements && announcements.isFetching) ||
    (preferences.notify_activities && activities.isFetching) ||
    (auditEnabled && audit.isFetching);
  const error =
    (preferences.notify_announcements && announcements.isError) ||
    (preferences.notify_activities && activities.isError) ||
    (auditEnabled && audit.isError);
  return (
    <div className="space-y-2 text-sm">
      <div className="flex justify-between gap-2">
        <p className="text-xs text-text-secondary">
          {l.recent} (7 {language === "en" ? "days" : "ရက်"})
        </p>
        <button
          type="button"
          disabled={loading}
          className="text-xs text-primary underline"
          onClick={() => {
            setCutoff(Date.now() - 7 * 24 * 60 * 60 * 1000);
            if (preferences.notify_announcements) void announcements.refetch();
            if (preferences.notify_activities) void activities.refetch();
            if (auditEnabled) void audit.refetch();
          }}
        >
          {l.reload}
        </button>
      </div>
      {loading && <p>{l.loading}</p>}
      {error && (
        <p role="alert" className="text-danger">
          {l.unavailable}
        </p>
      )}
      {!loading && !error && !items.length && !auditCount && (
        <p className="text-text-secondary">{l.empty}</p>
      )}
      {items.map(({ item, path, label }) => (
        <Link
          key={`${path}:${item.id}`}
          to={`${path}/${encodeURIComponent(item.id)}`}
          onClick={close}
          className="block rounded-md border border-border p-2"
        >
          <span className="block text-xs text-text-secondary">{label}</span>
          <span className="break-words font-medium">{item.title}</span>
        </Link>
      ))}
      {auditCount > 0 && (
        <Link
          to="/administration/audit-logs"
          onClick={close}
          className="block rounded-md border border-border p-2"
        >
          <span className="block">
            {l.adminRecent}: {new Intl.NumberFormat(locale).format(auditCount)}
          </span>
          <span className="text-xs text-primary">{l.audit}</span>
        </Link>
      )}
    </div>
  );
}
