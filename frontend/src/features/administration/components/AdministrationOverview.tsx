import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import { useAuth } from "@/auth/hooks/useAuth";
import type { AuthUser } from "@/auth/auth.types";
import { getAuthSessionVersion } from "@/auth/tokenStore";

import { useLanguage } from "@/i18n/useLanguage";
import { getRoleLabel } from "@/i18n/roleLabels";
import { hasRole, ROLE_ACCESS } from "@/permissions/roleAccess";

import {
  DashboardSection,
  DashboardStat,
} from "@/features/dashboard/components/DashboardSection";

import { formatDashboardNumber } from "@/features/dashboard/utils/dashboardFormatting";

import { administrationService } from "../services/administrationService";
import { auditLabels } from "@/features/audit/i18n/auditLabels";

interface AdministrationOverviewProps {
  compact?: boolean;
}

export function AdministrationOverview({
  compact = false,
}: AdministrationOverviewProps) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (
    isLoading ||
    !isAuthenticated ||
    !user ||
    !hasRole(user, ROLE_ACCESS.administration)
  ) {
    return null;
  }

  return (
    <AdministrationContent
      key={JSON.stringify([
        user.id,
        getAuthSessionVersion(),
        [...user.roles].sort(),
      ])}
      user={user}
      compact={compact}
    />
  );
}

function AdministrationContent({
  user,
  compact,
}: {
  user: AuthUser;
  compact: boolean;
}) {
  const { translations: t, locale, language } = useLanguage();

  const a = t.administration;
  const labels = auditLabels[language];
  const session = getAuthSessionVersion();

  const [page, setPage] = useState(1);

  const accountKey = [
    "administration",
    user.id,
    session,
    [...user.roles].sort().join("|"),
  ] as const;

  const summaryQuery = useQuery({
    queryKey: [...accountKey, "summary"],
    queryFn: () => administrationService.getSummary(),
    retry: false,
  });

  const auditQuery = useQuery({
    queryKey: [...accountKey, "audit", page, compact ? 5 : 20],
    queryFn: ({ signal }) =>
      administrationService.getAuditLogs(
        page,
        compact ? 5 : 20,
        session,
        signal,
      ),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const number = (value: number) => formatDashboardNumber(value, locale);

  function formatDate(value: string, timezone: string) {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "medium",
      timeZone: timezone,
    }).format(new Date(value));
  }

  function actionLabel(action: string) {
    if (Object.prototype.hasOwnProperty.call(a.actions, action)) {
      return a.actions[action as keyof typeof a.actions];
    }

    return action;
  }

  const modules = [
    {
      label: t.common.members,
      path: "/members",
      allowed: hasRole(user, ROLE_ACCESS.members),
    },
    {
      label: t.common.attendance,
      path: "/attendance",
      allowed: hasRole(user, ROLE_ACCESS.attendance),
    },
    {
      label: t.common.zones,
      path: "/zones",
      allowed: hasRole(user, ROLE_ACCESS.zones),
    },
    {
      label: t.common.reports,
      path: "/reports",
      allowed: hasRole(user, ROLE_ACCESS.reports),
    },
    {
      label: t.common.activities,
      path: "/activities",
      allowed: true,
    },
    {
      label: t.common.announcements,
      path: "/announcements",
      allowed: true,
    },
    {
      label: t.common.finance,
      path: "/finance",
      allowed: true,
    },
    {
      label: a.financialReports,
      path: "/finance",
      allowed: true,
    },
    {
      label: a.auditLogs,
      path: "/administration/audit-logs",
      allowed: true,
    },
    {
      label: a.staffAccounts,
      path: "/administration/staff",
      allowed: true,
    },
    {
      label: a.roles,
      path: "/administration/roles",
      allowed: true,
    },
    {
      label: a.systemConfiguration,
      path: "/administration/configuration",
      allowed: true,
    },
    {
      label: a.financialAudit,
      path: "/finance/audit-history",
      allowed: true,
    },
  ];

  return (
    <div className="min-w-0 space-y-4">
      <DashboardSection title={a.overview} query={summaryQuery}>
        {(summary) => (
          <>
            <p className="text-sm text-text-secondary">{a.description}</p>

            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <DashboardStat
                label={a.staffAccounts}
                value={number(summary.staff.total)}
              />

              <DashboardStat
                label={a.activeStaff}
                value={number(summary.staff.active)}
              />

              <DashboardStat
                label={a.inactiveStaff}
                value={number(summary.staff.inactive)}
              />

              <DashboardStat
                label={a.definedRoles}
                value={number(summary.roles.length)}
              />

              <DashboardStat
                label={a.auditEvents}
                value={number(summary.audit_events)}
              />
            </dl>

            <section
              aria-label={a.roles}
              className="rounded-xl border border-border p-4"
            >
              <h3 className="font-semibold text-primary">{a.roles}</h3>

              <div className="mt-3 flex flex-wrap gap-2">
                {summary.roles.map((role) => (
                  <span
                    key={role}
                    className="rounded-full bg-primary-light px-3 py-1 text-sm text-primary"
                  >
                    {getRoleLabel(role, t)}
                  </span>
                ))}
              </div>
            </section>

            <section
              aria-label={a.systemInformation}
              className="space-y-3 rounded-xl border border-border p-3"
            >
              <h3 className="font-semibold text-primary">
                {a.systemInformation}
              </h3>

              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  [a.application, summary.system.application],
                  [a.apiVersion, summary.system.api_version],
                  [a.databaseEngine, summary.system.database_engine],
                  [a.timezone, summary.system.timezone],
                  [
                    a.serverTime,
                    formatDate(
                      summary.system.server_time,
                      summary.system.timezone,
                    ),
                  ],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0 rounded-lg bg-ivory p-3">
                    <dt className="text-sm text-text-secondary">{label}</dt>

                    <dd className="mt-1 break-words font-medium text-primary">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              <p className="text-xs text-text-secondary">{a.readOnly}</p>
            </section>
          </>
        )}
      </DashboardSection>

      <div id="audit-logs" className="scroll-mt-28">
        <DashboardSection
          title={compact ? a.recentAuditLogs : a.auditLogs}
          query={auditQuery}
        >
          {(audit) => (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-text-secondary">{a.metadataOnly}</p>

                <span className="rounded-full bg-sage px-3 py-1 text-xs font-medium text-primary">
                  {a.readOnly}
                </span>
              </div>

              {audit.results.length === 0 ? (
                <p className="py-6 text-sm text-text-secondary">
                  {a.noAuditLogs}
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table
                    aria-label={compact ? a.recentAuditLogs : a.auditLogs}
                    className="w-full min-w-[640px] text-left text-sm"
                  >
                    <thead className="bg-sage text-primary">
                      <tr>
                        <th scope="col" className="p-3">
                          {a.action}
                        </th>

                        <th scope="col" className="p-3">
                          {a.resource}
                        </th>

                        {!compact && (
                          <th scope="col" className="p-3">
                            {a.resourceId}
                          </th>
                        )}

                        <th scope="col" className="p-3">
                          {a.actor}
                        </th>

                        <th scope="col" className="p-3">
                          {a.occurredAt}
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {audit.results.map((event) => (
                        <tr
                          key={event.id}
                          className="border-b border-border last:border-0"
                        >
                          <td className="p-3">
                            <span className="rounded-md bg-primary-light px-2 py-1 text-xs font-medium text-primary">
                              {actionLabel(event.action)}
                            </span>
                          </td>

                          <td className="p-3 font-medium">
                            {event.entity_type}
                          </td>

                          {!compact && (
                            <td className="p-3 font-mono text-xs">
                              {event.entity_id}
                            </td>
                          )}

                          <td className="p-3 font-mono text-xs">
                            {event.actor_id ?? a.unavailableActor}
                          </td>

                          <td className="whitespace-nowrap p-3 text-text-secondary">
                            {formatDate(
                              event.occurred_at,
                              summaryQuery.data?.system.timezone ?? "UTC",
                            )}{" "}
                            ({summaryQuery.data?.system.timezone ?? "UTC"})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {!compact && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={!audit.previous}
                    onClick={() =>
                      setPage((current) => Math.max(1, current - 1))
                    }
                    className="rounded-lg border border-border px-4 py-2 text-sm text-primary disabled:opacity-40"
                  >
                    {a.previous}
                  </button>

                  <span className="text-sm text-text-secondary">
                    {a.page} {number(page)}
                  </span>

                  <button
                    type="button"
                    disabled={!audit.next}
                    onClick={() => setPage((current) => current + 1)}
                    className="rounded-lg border border-border px-4 py-2 text-sm text-primary disabled:opacity-40"
                  >
                    {a.next}
                  </button>
                </div>
              )}
            </>
          )}
        </DashboardSection>
        <Link
          to="/administration/audit-logs"
          className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
        >
          {labels.general}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>

      <section
        aria-label={a.systemModules}
        className="space-y-3 rounded-xl border border-border bg-white p-3"
      >
        <h2 className="text-lg font-semibold text-primary">
          {a.systemModules}
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {modules.map((module) => (
            <div
              key={module.label}
              className="min-w-0 rounded-xl border border-border p-4"
            >
              {module.allowed && module.path ? (
                <Link
                  to={module.path}
                  className="flex items-center justify-between gap-2 font-medium text-primary hover:underline"
                >
                  {module.label}

                  <ArrowRight
                    size={16}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                </Link>
              ) : (
                <p className="font-medium text-text-primary">{module.label}</p>
              )}

              <p className="mt-2 text-xs text-text-secondary">
                {!module.allowed
                  ? a.restricted
                  : module.path
                    ? a.available
                    : a.notImplemented}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
