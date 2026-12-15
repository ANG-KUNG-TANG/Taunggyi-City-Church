import { useState } from "react";

import {
  useReportLabels,
  formatReportDate,
  formatReportRate,
} from "@/features/reports/i18n/reportLabels";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";

import {
  useAttendanceSummary,
  useMemberSummary,
} from "@/features/reports/hooks/useReports";
import { reportService } from "@/features/reports/services/reportService";

import type { ReportDateRange } from "@/features/reports/types/report.types";

interface MetricCardProps {
  title: string;
  value: string | number;
  description: string;
}

function MetricCard({ title, value, description }: MetricCardProps) {
  return (
    <Card padding="sm" className="h-full min-w-0">
      <p className="text-sm font-medium text-text-secondary">{title}</p>
      <p className="mt-1 break-words text-2xl font-semibold tabular-nums text-text-primary">
        {value}
      </p>
      <p className="mt-1 text-xs text-text-secondary">{description}</p>
    </Card>
  );
}

function downloadCsv(blob: Blob, filename: string) {
  const objectUrlApi = URL;
  const url = objectUrlApi.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => objectUrlApi.revokeObjectURL(url), 1000);
}

export function ReportsDashboardPage() {
  const { l, locale, formatNumber, errorMessage } = useReportLabels();
  // Draft dates are changed by the user.
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Applied dates are used by the report query and CSV export.
  const [appliedDateRange, setAppliedDateRange] = useState<ReportDateRange>({});

  const [isExportingMembers, setIsExportingMembers] = useState(false);
  const [isExportingAttendance, setIsExportingAttendance] = useState(false);
  const [exportError, setExportError] = useState<{
    kind: "members" | "attendance";
    error: unknown;
  } | null>(null);

  const invalidDateRange = Boolean(startDate && endDate && startDate > endDate);

  const memberQuery = useMemberSummary();
  const attendanceQuery = useAttendanceSummary(appliedDateRange);

  const memberSummary = memberQuery.data;
  const attendanceSummary = attendanceQuery.data;

  function applyDateRange() {
    if (invalidDateRange) {
      return;
    }

    setAppliedDateRange({
      ...(startDate ? { start_date: startDate } : {}),
      ...(endDate ? { end_date: endDate } : {}),
    });
  }

  function resetDateRange() {
    setStartDate("");
    setEndDate("");
    setAppliedDateRange({});
  }

  async function handleMemberExport() {
    setExportError(null);
    setIsExportingMembers(true);

    try {
      const blob = await reportService.exportMembers();
      downloadCsv(blob, "tcc-member-report.csv");
    } catch (error) {
      setExportError({ kind: "members", error });
    } finally {
      setIsExportingMembers(false);
    }
  }

  async function handleAttendanceExport() {
    if (invalidDateRange) {
      return;
    }

    setExportError(null);
    setIsExportingAttendance(true);

    try {
      const blob = await reportService.exportAttendance(appliedDateRange);

      const filename =
        [
          "tcc-attendance-report",
          appliedDateRange.start_date || "all-dates",
          appliedDateRange.end_date || "present",
        ].join("-") + ".csv";

      downloadCsv(blob, filename);
    } catch (error) {
      setExportError({ kind: "attendance", error });
    } finally {
      setIsExportingAttendance(false);
    }
  }

  return (
    <div className="min-w-0 space-y-4">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{l.heading}</h1>
          <p className="mt-1 text-sm text-text-secondary">{l.intro}</p>
        </div>

        <Badge variant="info">{l.overview}</Badge>
      </header>

      {/* Member summary */}
      <section
        aria-labelledby="reports-membership-heading"
        className="min-w-0 space-y-3"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2
              id="reports-membership-heading"
              className="text-lg font-semibold text-text-primary"
            >
              {l.membership}
            </h2>
            <p className="text-sm text-text-secondary">
              {l.membershipDescription}
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleMemberExport()}
            isLoading={isExportingMembers}
            disabled={
              memberQuery.isLoading ||
              memberQuery.isError ||
              !memberSummary ||
              isExportingMembers
            }
          >
            {l.exportMembers}
          </Button>
        </div>

        {memberQuery.isLoading ? (
          <div className="flex justify-center rounded-xl border border-border bg-white p-6">
            <Spinner size="lg" label={l.loadingMembers} />
          </div>
        ) : memberQuery.isError ? (
          <Card padding="sm">
            <div className="space-y-3">
              <p className="text-sm text-red-700" role="alert">
                {errorMessage(memberQuery.error, l.loadMembersError)}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void memberQuery.refetch()}
              >
                {l.retry}
              </Button>
            </div>
          </Card>
        ) : memberSummary ? (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <MetricCard
                title={l.totalMembers}
                value={formatNumber(memberSummary.total)}
                description={l.totalMembersDescription}
              />
              <MetricCard
                title={l.activeMembers}
                value={formatNumber(memberSummary.active)}
                description={l.activeMembersDescription}
              />
              <MetricCard
                title={l.inactiveMembers}
                value={formatNumber(memberSummary.inactive)}
                description={l.inactiveMembersDescription}
              />
            </div>

            <Card padding="sm">
              <CardHeader>
                <div>
                  <CardTitle>{l.byZone}</CardTitle>
                  <CardDescription>{l.byZoneDescription}</CardDescription>
                </div>
              </CardHeader>

              {memberSummary.by_zone.length > 0 ? (
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table
                    aria-label={l.byZone}
                    className="w-full min-w-[540px] text-left text-sm"
                  >
                    <thead>
                      <tr className="border-b border-border text-text-secondary">
                        <th scope="col" className="px-3 py-2 font-medium">
                          {l.zone}
                        </th>
                        <th
                          scope="col"
                          className="px-3 py-2 text-right font-medium"
                        >
                          {l.total}
                        </th>
                        <th
                          scope="col"
                          className="px-3 py-2 text-right font-medium"
                        >
                          {l.active}
                        </th>
                        <th
                          scope="col"
                          className="px-3 py-2 text-right font-medium"
                        >
                          {l.inactive}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {memberSummary.by_zone.map((zone) => (
                        <tr
                          key={zone.zone_id}
                          className="border-b border-border last:border-0"
                        >
                          <td className="px-3 py-2 font-medium text-text-primary">
                            {zone.zone}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatNumber(zone.total)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatNumber(zone.active)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatNumber(zone.inactive)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="py-4 text-sm text-text-secondary">{l.noZones}</p>
              )}
            </Card>
          </>
        ) : (
          <Card padding="sm">
            <p className="text-sm text-text-secondary">{l.noMembership}</p>
          </Card>
        )}
      </section>

      {/* Attendance summary */}
      <section
        aria-labelledby="reports-attendance-heading"
        className="min-w-0 space-y-3"
      >
        <div>
          <h2
            id="reports-attendance-heading"
            className="text-lg font-semibold text-text-primary"
          >
            {l.attendance}
          </h2>
          <p className="text-sm text-text-secondary">
            {l.attendanceDescription}
          </p>
        </div>

        <Card padding="sm">
          <div className="space-y-3">
            <div className="grid w-full max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label={l.startDate}
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(event) => setStartDate(event.target.value)}
              />

              <Input
                label={l.endDate}
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={applyDateRange}
                disabled={invalidDateRange || attendanceQuery.isFetching}
              >
                {l.applyDates}
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={resetDateRange}
                disabled={
                  !startDate &&
                  !endDate &&
                  !appliedDateRange.start_date &&
                  !appliedDateRange.end_date
                }
              >
                {l.clearDates}
              </Button>

              <div className="flex min-w-0 sm:ml-auto">
                <Button
                  size="sm"
                  onClick={() => void handleAttendanceExport()}
                  isLoading={isExportingAttendance}
                  disabled={
                    invalidDateRange ||
                    attendanceQuery.isLoading ||
                    attendanceQuery.isError ||
                    isExportingAttendance ||
                    !attendanceSummary
                  }
                >
                  {l.exportAttendance}
                </Button>
              </div>
            </div>

            {invalidDateRange && (
              <p className="text-sm text-red-700" role="alert">
                {l.invalidRange}
              </p>
            )}
          </div>
        </Card>

        {attendanceQuery.isLoading ? (
          <div className="flex justify-center rounded-xl border border-border bg-white p-6">
            <Spinner size="lg" label={l.loadingAttendance} />
          </div>
        ) : attendanceQuery.isError ? (
          <Card padding="sm">
            <div className="space-y-3">
              <p className="text-sm text-red-700" role="alert">
                {errorMessage(attendanceQuery.error, l.loadAttendanceError)}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void attendanceQuery.refetch()}
              >
                {l.retry}
              </Button>
            </div>
          </Card>
        ) : attendanceSummary ? (
          <>
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-white px-3 py-2 text-xs text-text-secondary">
              <span>
                {l.reportingPeriod}{" "}
                {attendanceSummary.start_date
                  ? formatReportDate(attendanceSummary.start_date, locale)
                  : l.allDates}
              </span>
              <span aria-hidden="true">—</span>
              <span>
                {attendanceSummary.end_date
                  ? formatReportDate(attendanceSummary.end_date, locale)
                  : l.untilPresent}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <MetricCard
                title={l.attendanceRate}
                value={formatReportRate(
                  attendanceSummary.attendance_rate,
                  locale,
                )}
                description={l.attendanceRateDescription}
              />
              <MetricCard
                title={l.sessions}
                value={formatNumber(attendanceSummary.session_count)}
                description={l.sessionsDescription}
              />
              <MetricCard
                title={l.recordedMembers}
                value={formatNumber(attendanceSummary.recorded_members)}
                description={l.recordedMembersDescription}
              />
              <MetricCard
                title={l.present}
                value={formatNumber(attendanceSummary.present_count)}
                description={l.presentDescription}
              />
              <MetricCard
                title={l.absent}
                value={formatNumber(attendanceSummary.absent_count)}
                description={l.absentDescription}
              />
              <MetricCard
                title={l.visitors}
                value={formatNumber(attendanceSummary.visitor_count)}
                description={l.visitorsDescription}
              />
            </div>
          </>
        ) : (
          <Card padding="sm">
            <p className="text-sm text-text-secondary">{l.noAttendance}</p>
          </Card>
        )}
      </section>

      {exportError && (
        <Card padding="sm">
          <p className="text-sm text-red-700" role="alert">
            {errorMessage(
              exportError.error,
              exportError.kind === "members"
                ? l.exportMembersError
                : l.exportAttendanceError,
            )}
          </p>
        </Card>
      )}
    </div>
  );
}
