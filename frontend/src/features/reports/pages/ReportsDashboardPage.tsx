import { useState } from "react";

import { getApiErrorMessage } from "@/api/errorHandler";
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
    <Card className="h-full">
      <p className="text-sm font-medium text-text-secondary">{title}</p>
      <p className="mt-2 text-3xl font-bold tabular-nums text-text-primary">
        {value}
      </p>
      <p className="mt-1 text-xs text-text-secondary">{description}</p>
    </Card>
  );
}

function downloadCsv(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat().format(value);
}

export function ReportsDashboardPage() {
  // Draft dates are changed by the user.
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Applied dates are used by the report query and CSV export.
  const [appliedDateRange, setAppliedDateRange] = useState<ReportDateRange>({});

  const [isExportingMembers, setIsExportingMembers] = useState(false);
  const [isExportingAttendance, setIsExportingAttendance] = useState(false);
  const [exportError, setExportError] = useState("");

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
    setExportError("");
    setIsExportingMembers(true);

    try {
      const blob = await reportService.exportMembers();
      downloadCsv(blob, "tcc-member-report.csv");
    } catch (error) {
      setExportError(
        getApiErrorMessage(error, "Unable to export the member report."),
      );
    } finally {
      setIsExportingMembers(false);
    }
  }

  async function handleAttendanceExport() {
    if (invalidDateRange) {
      return;
    }

    setExportError("");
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
      setExportError(
        getApiErrorMessage(error, "Unable to export the attendance report."),
      );
    } finally {
      setIsExportingAttendance(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            Operational Reports
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Review membership statistics, attendance performance, and
            organisational activity.
          </p>
        </div>

        <Badge variant="info">Reports Overview</Badge>
      </header>

      {/* Member summary */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-text-primary">
              Membership Summary
            </h2>
            <p className="text-sm text-text-secondary">
              Current membership statistics within your authorised scope.
            </p>
          </div>

          <Button
            variant="outline"
            onClick={() => void handleMemberExport()}
            isLoading={isExportingMembers}
            disabled={memberQuery.isLoading || !memberSummary}
          >
            Export Members CSV
          </Button>
        </div>

        {memberQuery.isLoading ? (
          <div className="flex justify-center rounded-xl border border-border bg-white p-10">
            <Spinner size="lg" label="Loading membership report" />
          </div>
        ) : memberQuery.isError ? (
          <Card>
            <div className="space-y-3">
              <p className="text-sm text-red-700">
                {getApiErrorMessage(
                  memberQuery.error,
                  "Unable to load the membership report.",
                )}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void memberQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          </Card>
        ) : memberSummary ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <MetricCard
                title="Total Members"
                value={formatNumber(memberSummary.total)}
                description="All members in your authorised scope"
              />
              <MetricCard
                title="Active Members"
                value={formatNumber(memberSummary.active)}
                description="Currently active membership records"
              />
              <MetricCard
                title="Inactive Members"
                value={formatNumber(memberSummary.inactive)}
                description="Currently inactive membership records"
              />
            </div>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Membership by Zone</CardTitle>
                  <CardDescription>
                    Distribution of active and inactive members across
                    accessible zones.
                  </CardDescription>
                </div>
              </CardHeader>

              {memberSummary.by_zone.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-text-secondary">
                        <th className="px-3 py-3 font-medium">Zone</th>
                        <th className="px-3 py-3 text-right font-medium">
                          Total
                        </th>
                        <th className="px-3 py-3 text-right font-medium">
                          Active
                        </th>
                        <th className="px-3 py-3 text-right font-medium">
                          Inactive
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {memberSummary.by_zone.map((zone) => (
                        <tr
                          key={zone.zone_id}
                          className="border-b border-border last:border-0"
                        >
                          <td className="px-3 py-3 font-medium text-text-primary">
                            {zone.zone}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">
                            {formatNumber(zone.total)}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">
                            {formatNumber(zone.active)}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">
                            {formatNumber(zone.inactive)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="py-4 text-sm text-text-secondary">
                  No zone membership data is currently available.
                </p>
              )}
            </Card>
          </>
        ) : (
          <Card>
            <p className="text-sm text-text-secondary">
              No membership report is currently available.
            </p>
          </Card>
        )}
      </section>

      {/* Attendance summary */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">
            Attendance Summary
          </h2>
          <p className="text-sm text-text-secondary">
            Review attendance records within a selected reporting period.
          </p>
        </div>

        <Card>
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Start date"
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(event) => setStartDate(event.target.value)}
              />

              <Input
                label="End date"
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
                Apply date range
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
                Clear dates
              </Button>

              <div className="sm:ml-auto">
                <Button
                  size="sm"
                  onClick={() => void handleAttendanceExport()}
                  isLoading={isExportingAttendance}
                  disabled={
                    invalidDateRange ||
                    attendanceQuery.isLoading ||
                    !attendanceSummary
                  }
                >
                  Export Attendance CSV
                </Button>
              </div>
            </div>

            {invalidDateRange && (
              <p className="text-sm text-red-700" role="alert">
                The start date must not be later than the end date.
              </p>
            )}
          </div>
        </Card>

        {attendanceQuery.isLoading ? (
          <div className="flex justify-center rounded-xl border border-border bg-white p-10">
            <Spinner size="lg" label="Loading attendance report" />
          </div>
        ) : attendanceQuery.isError ? (
          <Card>
            <div className="space-y-3">
              <p className="text-sm text-red-700">
                {getApiErrorMessage(
                  attendanceQuery.error,
                  "Unable to load the attendance report.",
                )}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void attendanceQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          </Card>
        ) : attendanceSummary ? (
          <>
            <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
              <span>
                Reporting period:{" "}
                {attendanceSummary.start_date ?? "All available dates"}
              </span>
              <span aria-hidden="true">—</span>
              <span>{attendanceSummary.end_date ?? "Present"}</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <MetricCard
                title="Attendance Rate"
                value={`${attendanceSummary.attendance_rate.toFixed(1)}%`}
                description="Present members as a percentage of recorded attendance"
              />
              <MetricCard
                title="Sessions"
                value={formatNumber(attendanceSummary.session_count)}
                description="Attendance sessions in this period"
              />
              <MetricCard
                title="Recorded Members"
                value={formatNumber(attendanceSummary.recorded_members)}
                description="Members with recorded attendance"
              />
              <MetricCard
                title="Present"
                value={formatNumber(attendanceSummary.present_count)}
                description="Recorded member attendances marked present"
              />
              <MetricCard
                title="Absent"
                value={formatNumber(attendanceSummary.absent_count)}
                description="Recorded member attendances marked absent"
              />
              <MetricCard
                title="Visitors"
                value={formatNumber(attendanceSummary.visitor_count)}
                description="Visitors reported across attendance sessions"
              />
            </div>
          </>
        ) : (
          <Card>
            <p className="text-sm text-text-secondary">
              No attendance report is currently available.
            </p>
          </Card>
        )}
      </section>

      {exportError && (
        <Card>
          <p className="text-sm text-red-700" role="alert">
            {exportError}
          </p>
        </Card>
      )}
    </div>
  );
}
