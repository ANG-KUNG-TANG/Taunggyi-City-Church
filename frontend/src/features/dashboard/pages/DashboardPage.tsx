import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Activity, ArrowRight } from "lucide-react";

import { useAuth } from "@/auth/hooks/useAuth";
import { ROLE_CODES, type AuthUser } from "@/auth/auth.types";
import { getAuthSessionVersion } from "@/auth/tokenStore";

import { useLanguage } from "@/i18n/useLanguage";
import { workspaceLabels } from "@/i18n/workspaceLabels";
import { getRoleLabel } from "@/i18n/roleLabels";

import { hasRole, ROLE_ACCESS } from "@/permissions/roleAccess";

import { reportService } from "@/features/reports/services/reportService";
import { financeService } from "@/features/finance/services/financeService";
import { activityService } from "@/features/activities/services/activityService";
import { announcementService } from "@/features/announcements/services/announcementService";

import {
  DashboardSection,
  DashboardStat,
} from "../components/DashboardSection";

import {
  formatDashboardNumber,
  formatDashboardPercentage,
  formatDashboardAmount,
} from "../utils/dashboardFormatting";
import { AdministrationOverview } from "@/features/administration/components/AdministrationOverview";

/* -------------------------------------------------------------------------- */
/* Shared layout                                                              */
/* -------------------------------------------------------------------------- */

const statGrid = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3";

/* -------------------------------------------------------------------------- */
/* Dashboard entry point                                                      */
/* -------------------------------------------------------------------------- */

export function DashboardPage() {
  const { user } = useAuth();

  if (!user || !hasRole(user, ROLE_ACCESS.dashboard)) {
    return null;
  }

  return <DashboardContent user={user} />;
}

/* -------------------------------------------------------------------------- */
/* Dashboard content                                                          */
/* -------------------------------------------------------------------------- */

interface DashboardContentProps {
  user: AuthUser;
}

function DashboardContent({ user }: DashboardContentProps) {
  const { translations: t, locale, language } = useLanguage();

  const d = t.dashboard;
  const pulse = workspaceLabels[language];
  const knownRoles = Object.values(ROLE_CODES).filter((role) =>
    user.roles.includes(role),
  );
  const roleTitle =
    knownRoles.length !== 1
      ? pulse.pulseMultipleRoles
      : knownRoles[0] === ROLE_CODES.PASTOR
        ? pulse.pulsePastor
        : knownRoles[0] === ROLE_CODES.ADMINISTRATOR
          ? pulse.pulseAdministrator
          : pulse.pulseZoneLeader;

  /* ------------------------------------------------------------------------ */
  /* Role-based access                                                        */
  /* ------------------------------------------------------------------------ */

  const canViewReports = hasRole(user, ROLE_ACCESS.reports);

  const canViewFinance = hasRole(user, ROLE_ACCESS.finance);

  const canViewActivities = hasRole(user, ROLE_ACCESS.activities);

  const canViewAnnouncements = hasRole(user, ROLE_ACCESS.announcements);

  const canViewAdministration = hasRole(user, ROLE_ACCESS.administration);

  /* ------------------------------------------------------------------------ */
  /* Account-specific query keys                                              */
  /* ------------------------------------------------------------------------ */

  const accountKey = [
    "dashboard",
    user.id,
    getAuthSessionVersion(),
    [...user.roles].sort().join("|"),
  ] as const;

  /* ------------------------------------------------------------------------ */
  /* Operational queries                                                      */
  /* ------------------------------------------------------------------------ */

  const membersQuery = useQuery({
    queryKey: [...accountKey, "members"],
    queryFn: () => reportService.getMemberSummary(),
    enabled: canViewReports,
    retry: false,
  });

  const attendanceQuery = useQuery({
    queryKey: [...accountKey, "attendance"],
    queryFn: () => reportService.getAttendanceSummary(),
    enabled: canViewReports,
    retry: false,
  });

  /* ------------------------------------------------------------------------ */
  /* Activities query                                                         */
  /* ------------------------------------------------------------------------ */

  const activitiesQuery = useQuery({
    queryKey: [...accountKey, "activities"],

    queryFn: async () => {
      const activities = await activityService.getManagementActivities();

      return {
        total: activities.length,

        published: activities.filter(
          (activity) => activity.status === "PUBLISHED",
        ).length,

        draft: activities.filter((activity) => activity.status === "DRAFT")
          .length,

        archived: activities.filter(
          (activity) => activity.status === "ARCHIVED",
        ).length,
      };
    },

    enabled: canViewActivities,
    retry: false,
  });

  /* ------------------------------------------------------------------------ */
  /* Announcements query                                                      */
  /* ------------------------------------------------------------------------ */

  const announcementsQuery = useQuery({
    queryKey: [...accountKey, "announcements"],

    queryFn: async () => {
      const response = await announcementService.getManagementAnnouncements();

      return {
        total: response.count,
      };
    },

    enabled: canViewAnnouncements,
    retry: false,
  });

  /* ------------------------------------------------------------------------ */
  /* Financial queries                                                        */
  /* ------------------------------------------------------------------------ */

  const financeQuery = useQuery({
    queryKey: [...accountKey, "finance"],
    queryFn: () => financeService.getFinancialSummary(),
    enabled: canViewFinance,
    retry: false,
  });

  const pendingQuery = useQuery({
    queryKey: [...accountKey, "pending-finance"],

    queryFn: async () => {
      const { pending } = await financeService.getPendingAuthorisationsReport();

      return {
        donations: pending.donations.length,
        funds: pending.fund_transactions.length,
        adjustments: pending.adjustments.length,
      };
    },

    enabled: canViewFinance,
    retry: false,
  });

  /* ------------------------------------------------------------------------ */
  /* Locale-aware formatting                                                  */
  /* ------------------------------------------------------------------------ */

  const number = (value: number) => formatDashboardNumber(value, locale);

  const percentage = (value: number) =>
    formatDashboardPercentage(value, locale);

  /* ------------------------------------------------------------------------ */
  /* Permission-filtered quick access                                         */
  /* ------------------------------------------------------------------------ */

  const links = [
    {
      path: "/members",
      label: t.common.members,
      roles: ROLE_ACCESS.members,
    },
    {
      path: "/attendance",
      label: t.common.attendance,
      roles: ROLE_ACCESS.attendance,
    },
    {
      path: "/zones",
      label: t.common.zones,
      roles: ROLE_ACCESS.zones,
    },
    {
      path: "/activities",
      label: t.common.activities,
      roles: ROLE_ACCESS.activities,
    },
    {
      path: "/announcements",
      label: t.common.announcements,
      roles: ROLE_ACCESS.announcements,
    },
    {
      path: "/reports",
      label: t.common.reports,
      roles: ROLE_ACCESS.reports,
    },
    {
      path: "/finance",
      label: t.common.finance,
      roles: ROLE_ACCESS.finance,
    },
    {
      path: "/administration",
      label: t.common.administration,
      roles: ROLE_ACCESS.administration,
    },
  ].filter((item) => hasRole(user, item.roles));

  return (
    <div className="tcc-pulse min-w-0 space-y-4">
      {/* Welcome header */}

      <header className="tcc-pulse-hero rounded-xl p-4 text-white sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">{pulse.pulse}</h1>
          <Activity
            size={26}
            className="shrink-0 text-[#e5ba61]"
            aria-hidden="true"
          />
        </div>
        <p className="mt-1 text-sm font-semibold text-[#e5ba61]">{roleTitle}</p>
        <p className="mt-2 break-words text-base">
          {d.welcome}, {user.email}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {user.roles.map((role) => (
            <span
              key={role}
              className="rounded-full bg-white/15 px-3 py-1 text-sm"
            >
              {getRoleLabel(role, t)}
            </span>
          ))}
        </div>

        <p className="mt-2 text-sm text-white/90">{d.overviewDescription}</p>
        <p className="tcc-pulse-motto mt-3 text-xs">{pulse.pulseMotto}</p>
      </header>
      {canViewAdministration && <AdministrationOverview compact />}

      {/* Member and attendance reports */}

      {canViewReports && (
        <>
          {/* Member overview */}

          <DashboardSection title={d.memberOverview} query={membersQuery}>
            {(summary) => (
              <>
                <dl className={statGrid}>
                  <DashboardStat
                    label={d.totalMembers}
                    value={number(summary.total)}
                  />

                  <DashboardStat
                    label={d.activeMembers}
                    value={number(summary.active)}
                  />

                  <DashboardStat
                    label={d.inactiveMembers}
                    value={number(summary.inactive)}
                  />
                </dl>

                {/* Members by zone */}

                <h3 className="font-medium text-primary">{d.zoneBreakdown}</h3>

                {summary.by_zone.length === 0 ? (
                  <p className="text-sm text-text-secondary">{d.noData}</p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-sage text-primary">
                        <tr>
                          <th scope="col" className="p-3">
                            {d.zone}
                          </th>

                          <th scope="col" className="p-3">
                            {d.totalMembers}
                          </th>

                          <th scope="col" className="p-3">
                            {d.activeMembers}
                          </th>

                          <th scope="col" className="p-3">
                            {d.inactiveMembers}
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {summary.by_zone.map((zone) => (
                          <tr
                            key={zone.zone_id}
                            className="border-b border-border last:border-0"
                          >
                            <th
                              scope="row"
                              className="p-3 font-medium text-text-primary"
                            >
                              {zone.zone}
                            </th>

                            <td className="p-3 tabular-nums">
                              {number(zone.total)}
                            </td>

                            <td className="p-3 tabular-nums">
                              {number(zone.active)}
                            </td>

                            <td className="p-3 tabular-nums">
                              {number(zone.inactive)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </DashboardSection>

          {/* Attendance overview */}

          <DashboardSection
            title={d.attendanceOverview}
            query={attendanceQuery}
          >
            {(summary) => (
              <>
                <p className="text-sm text-text-secondary">
                  {d.allAvailableDates}
                </p>

                <dl className={statGrid}>
                  <DashboardStat
                    label={d.sessions}
                    value={number(summary.session_count)}
                  />

                  <DashboardStat
                    label={d.attendanceRate}
                    value={
                      summary.recorded_members > 0
                        ? percentage(summary.attendance_rate)
                        : "—"
                    }
                  />

                  <DashboardStat
                    label={d.visitors}
                    value={number(summary.visitor_count)}
                  />

                  <DashboardStat
                    label={d.present}
                    value={number(summary.present_count)}
                  />

                  <DashboardStat
                    label={d.absent}
                    value={number(summary.absent_count)}
                  />

                  <DashboardStat
                    label={d.attendanceRecords}
                    value={number(summary.recorded_members)}
                  />
                </dl>

                {/* Accessible attendance visualization */}

                {summary.recorded_members > 0 ? (
                  <div className="space-y-3 rounded-xl border border-border p-4">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-sm font-medium text-primary">
                        {d.attendanceRate}
                      </h3>

                      <span className="text-lg font-bold tabular-nums text-primary">
                        {percentage(summary.attendance_rate)}
                      </span>
                    </div>

                    <svg
                      viewBox="0 0 100 4"
                      preserveAspectRatio="none"
                      aria-label={`${d.present}: ${number(
                        summary.present_count,
                      )}, ${d.absent}: ${number(summary.absent_count)}`}
                      className="h-4 w-full overflow-hidden rounded-full"
                    >
                      <title>
                        {`${d.present}: ${number(
                          summary.present_count,
                        )}, ${d.absent}: ${number(summary.absent_count)}`}
                      </title>

                      <rect width="100" height="4" className="fill-red-200" />

                      <rect
                        width={Math.max(
                          0,
                          Math.min(100, summary.attendance_rate),
                        )}
                        height="4"
                        className="fill-primary"
                      />
                    </svg>

                    {/* Attendance chart legend */}

                    <div className="flex flex-wrap justify-between gap-3 text-sm">
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 shrink-0 rounded-full bg-primary"
                        />

                        <span className="text-text-secondary">{d.present}</span>

                        <span className="font-medium tabular-nums text-primary">
                          {number(summary.present_count)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 shrink-0 rounded-full bg-red-200"
                        />

                        <span className="text-text-secondary">{d.absent}</span>

                        <span className="font-medium tabular-nums text-red-700">
                          {number(summary.absent_count)}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-text-secondary">
                    {d.noAttendanceRecords}
                  </p>
                )}
              </>
            )}
          </DashboardSection>
        </>
      )}

      {/* Activities overview */}

      {canViewActivities && (
        <DashboardSection title={t.common.activities} query={activitiesQuery}>
          {(summary) => (
            <dl className={statGrid}>
              <DashboardStat
                label={d.totalActivities}
                value={number(summary.total)}
              />

              <DashboardStat
                label={d.published}
                value={number(summary.published)}
              />

              <DashboardStat label={d.draft} value={number(summary.draft)} />

              <DashboardStat
                label={d.archived}
                value={number(summary.archived)}
              />
            </dl>
          )}
        </DashboardSection>
      )}

      {/* Announcements overview */}

      {canViewAnnouncements && (
        <DashboardSection
          title={t.common.announcements}
          query={announcementsQuery}
        >
          {(summary) => (
            <dl className={statGrid}>
              <DashboardStat
                label={d.totalAnnouncements}
                value={number(summary.total)}
              />
            </dl>
          )}
        </DashboardSection>
      )}

      {/* Finance overview: Pastor and Administrator only */}

      {canViewFinance && (
        <>
          {/* Confirmed financial totals */}

          <DashboardSection title={d.financialOverview} query={financeQuery}>
            {(summary) => (
              <>
                <p className="text-sm text-text-secondary">
                  {d.authorisedOnly} {d.allAvailableDates}
                </p>

                <div className={statGrid}>
                  <CurrencyTotals
                    title={d.donations}
                    totals={summary.confirmed.donations}
                  />

                  <CurrencyTotals
                    title={d.fundIncome}
                    totals={summary.confirmed.fund_income}
                  />

                  <CurrencyTotals
                    title={d.fundExpenses}
                    totals={summary.confirmed.fund_expenses}
                  />
                </div>
              </>
            )}
          </DashboardSection>

          {/* Pending financial authorisations */}

          <DashboardSection
            title={d.pendingAuthorisations}
            query={pendingQuery}
          >
            {(pending) => (
              <dl className={statGrid}>
                <DashboardStat
                  label={d.donations}
                  value={number(pending.donations)}
                />

                <DashboardStat
                  label={d.fundTransactions}
                  value={number(pending.funds)}
                />

                <DashboardStat
                  label={d.adjustments}
                  value={number(pending.adjustments)}
                />
              </dl>
            )}
          </DashboardSection>
        </>
      )}

      {/* Permission-filtered quick access */}

      <section aria-label={d.quickAccess} className="space-y-4">
        <h2 className="text-lg font-semibold text-primary">{d.quickAccess}</h2>

        <div className={statGrid}>
          {links.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border bg-white p-4 font-medium text-primary transition-colors hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="min-w-0 break-words">{item.label}</span>

              <ArrowRight size={18} className="shrink-0" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Currency totals                                                            */
/* -------------------------------------------------------------------------- */

interface CurrencyTotalsProps {
  title: string;
  totals: Record<string, string>;
}

function CurrencyTotals({ title, totals }: CurrencyTotalsProps) {
  const { translations: t, locale } = useLanguage();

  const entries = Object.entries(totals).sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="min-w-0 rounded-xl border border-border bg-ivory p-4">
      <h3 className="font-medium text-primary">{title}</h3>

      {entries.length === 0 ? (
        <p className="mt-3 text-sm text-text-secondary">{t.dashboard.noData}</p>
      ) : (
        <dl className="mt-3 space-y-3">
          {entries.map(([currency, amount]) => (
            <div
              key={currency}
              className="border-b border-border pb-3 last:border-0 last:pb-0"
            >
              <dt className="text-xs font-medium text-text-secondary">
                {currency}
              </dt>

              <dd className="mt-1 break-all text-xl font-semibold tabular-nums text-primary">
                {formatDashboardAmount(amount, locale)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
