import { useMemo, useState } from "react";

import { getApiErrorMessage } from "@/api/errorHandler";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

import { useZones } from "@/features/members/hooks/useZones";
import { useManagementActivities } from "@/features/activities/hooks/useActivities";

import {
  useAttendanceReport,
  useAttendanceSessions,
  useCreateAttendanceSession,
  useOpenAttendanceSession,
  useCloseAttendanceSession,
} from "@/features/attendance/hooks/useAttendance";

import type {
  AttendanceScope,
  AttendanceSession,
  AttendanceSessionStatus,
} from "@/features/attendance/types/attendance.types";
import { AttendanceSessionPanel } from "@/features/attendance/components/AttendanceSessionPanel";

const statusVariants = {
  DRAFT: "default",
  OPEN: "success",
  CLOSED: "info",
  ARCHIVED: "warning",
} as const;

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatTime(value: string) {
  return value.slice(0, 5);
}

function localToday() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function SessionStatus({ status }: { status: AttendanceSessionStatus }) {
  return <Badge variant={statusVariants[status]}>{status}</Badge>;
}

export function AttendanceManagementPage() {
  const zonesQuery = useZones();
  const activitiesQuery = useManagementActivities();

  const [scope, setScope] = useState<AttendanceScope>("ZONE");
  const [zoneId, setZoneId] = useState("");
  const [activityId, setActivityId] = useState("");
  const [date, setDate] = useState(localToday());
  const [startTime, setStartTime] = useState("09:00");

  const [statusFilter, setStatusFilter] = useState<
    AttendanceSessionStatus | ""
  >("");
  const [zoneFilter, setZoneFilter] = useState("");

  const [reportStart, setReportStart] = useState("");
  const [reportEnd, setReportEnd] = useState("");

  const [selectedSession, setSelectedSession] =
    useState<AttendanceSession | null>(null);
  const sessionParams = useMemo(
    () => ({
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(zoneFilter ? { zone_id: zoneFilter } : {}),
    }),
    [statusFilter, zoneFilter],
  );

  const reportParams = useMemo(
    () => ({
      ...(reportStart ? { start_date: reportStart } : {}),
      ...(reportEnd ? { end_date: reportEnd } : {}),
    }),
    [reportStart, reportEnd],
  );

  const sessionsQuery = useAttendanceSessions(sessionParams);
  const reportQuery = useAttendanceReport(reportParams);

  const createMutation = useCreateAttendanceSession();
  const openMutation = useOpenAttendanceSession();
  const closeMutation = useCloseAttendanceSession();

  const zones = useMemo(() => zonesQuery.data ?? [], [zonesQuery.data]);

  const activeZones = useMemo(
    () => zones.filter((zone) => zone.is_active),
    [zones],
  );

  const activities = (activitiesQuery.data ?? []).filter(
    (activity) => activity.status === "PUBLISHED",
  );

  const sessions = sessionsQuery.data ?? [];
  const reports = reportQuery.data?.results ?? [];

  const zoneNames = useMemo(
    () => new Map(zones.map((zone) => [zone.id, zone.name])),
    [zones],
  );

  function handleCreateSession(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (scope === "ZONE" && !zoneId) return;

    createMutation.mutate(
      {
        date,
        start_time: startTime,
        scope,
        ...(scope === "ZONE" ? { zone_id: zoneId } : {}),
        ...(activityId ? { activity_id: activityId } : {}),
      },
      {
        onSuccess: () => {
          setActivityId("");
          setZoneId("");
        },
      },
    );
  }

  function handleOpen(session: AttendanceSession) {
    if (
      window.confirm(
        "Open this attendance session? Attendance can then be recorded.",
      )
    ) {
      openMutation.mutate(session.id);
    }
  }

  function handleClose(session: AttendanceSession) {
    if (
      window.confirm(
        "Close this attendance session? No further attendance entries can be submitted.",
      )
    ) {
      closeMutation.mutate(session.id);
    }
  }

  const mutationError =
    createMutation.error || openMutation.error || closeMutation.error;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">
          Attendance Management
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Create attendance sessions, manage their status, and review attendance
          reports.
        </p>
      </div>

      {mutationError && (
        <div
          className="rounded-lg border border-red-200 bg-red-50 p-4"
          role="alert"
        >
          <p className="text-sm text-danger">
            {getApiErrorMessage(
              mutationError,
              "The attendance operation could not be completed.",
            )}
          </p>
        </div>
      )}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Create attendance session</CardTitle>
            <CardDescription>
              New sessions are created in draft status.
            </CardDescription>
          </div>
        </CardHeader>

        <form onSubmit={handleCreateSession} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="attendance-date"
                className="mb-1 block text-sm font-medium"
              >
                Session date
              </label>
              <input
                id="attendance-date"
                type="date"
                required
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="attendance-time"
                className="mb-1 block text-sm font-medium"
              >
                Start time
              </label>
              <input
                id="attendance-time"
                type="time"
                required
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="attendance-scope"
                className="mb-1 block text-sm font-medium"
              >
                Attendance scope
              </label>
              <select
                id="attendance-scope"
                value={scope}
                onChange={(event) => {
                  setScope(event.target.value as AttendanceScope);
                  setZoneId("");
                }}
                className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
              >
                <option value="ZONE">Zone</option>
                <option value="CHURCH_WIDE">Church-wide</option>
              </select>
            </div>

            {scope === "ZONE" && (
              <div>
                <label
                  htmlFor="attendance-zone"
                  className="mb-1 block text-sm font-medium"
                >
                  Zone
                </label>
                <select
                  id="attendance-zone"
                  required
                  value={zoneId}
                  onChange={(event) => setZoneId(event.target.value)}
                  className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select a zone</option>
                  {activeZones.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="sm:col-span-2">
              <label
                htmlFor="attendance-activity"
                className="mb-1 block text-sm font-medium"
              >
                Related activity (optional)
              </label>
              <select
                id="attendance-activity"
                value={activityId}
                onChange={(event) => setActivityId(event.target.value)}
                className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
              >
                <option value="">No related activity</option>
                {activities.map((activity) => (
                  <option key={activity.id} value={activity.id}>
                    {activity.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(zonesQuery.isError || activitiesQuery.isError) && (
            <p className="text-sm text-danger" role="alert">
              {zonesQuery.isError
                ? getApiErrorMessage(zonesQuery.error, "Unable to load zones.")
                : getApiErrorMessage(
                    activitiesQuery.error,
                    "Unable to load activities.",
                  )}
            </p>
          )}

          <div className="flex justify-end">
            <Button
              type="submit"
              isLoading={createMutation.isPending}
              disabled={
                (scope === "ZONE" && !zoneId) ||
                zonesQuery.isLoading ||
                createMutation.isPending
              }
            >
              Create session
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Attendance sessions</CardTitle>
            <CardDescription>
              View and manage existing attendance sessions.
            </CardDescription>
          </div>
        </CardHeader>

        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="session-status-filter"
              className="mb-1 block text-sm font-medium"
            >
              Filter by status
            </label>
            <select
              id="session-status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value as AttendanceSessionStatus | "",
                )
              }
              className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
            >
              <option value="">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="session-zone-filter"
              className="mb-1 block text-sm font-medium"
            >
              Filter by zone
            </label>
            <select
              id="session-zone-filter"
              value={zoneFilter}
              onChange={(event) => setZoneFilter(event.target.value)}
              className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
            >
              <option value="">All zones</option>
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {sessionsQuery.isLoading ? (
          <div className="flex min-h-40 items-center justify-center">
            <Spinner size="lg" label="Loading attendance sessions" />
          </div>
        ) : sessionsQuery.isError ? (
          <div className="rounded-lg bg-red-50 p-4 text-sm text-danger">
            {getApiErrorMessage(
              sessionsQuery.error,
              "Unable to load attendance sessions.",
            )}
            <Button
              className="mt-3"
              size="sm"
              variant="outline"
              onClick={() => sessionsQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : sessions.length === 0 ? (
          <div className="py-10 text-center">
            <p className="font-medium text-text-primary">
              No attendance sessions found
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              Create a session to begin managing attendance.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-sage/40 text-text-secondary">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 font-medium">Scope</th>
                  <th className="px-4 py-3 font-medium">Zone</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sessions.map((session) => (
                  <tr key={session.id} className="hover:bg-sage/20">
                    <td className="px-4 py-4">{formatDate(session.date)}</td>
                    <td className="px-4 py-4">
                      {formatTime(session.start_time)}
                    </td>
                    <td className="px-4 py-4">
                      {session.scope === "ZONE" ? "Zone" : "Church-wide"}
                    </td>
                    <td className="px-4 py-4">
                      {session.zone
                        ? (zoneNames.get(session.zone) ?? "Unknown zone")
                        : "—"}
                    </td>
                    <td className="px-4 py-4">
                      <SessionStatus status={session.status} />
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedSession(session)}
                        >
                          Manage Attendance
                        </Button>

                        {session.status === "DRAFT" && (
                          <Button
                            size="sm"
                            isLoading={
                              openMutation.isPending &&
                              openMutation.variables === session.id
                            }
                            disabled={openMutation.isPending}
                            onClick={() => handleOpen(session)}
                          >
                            Open
                          </Button>
                        )}
                        {selectedSession && (
                          <AttendanceSessionPanel
                            session={selectedSession}
                            onClose={() => setSelectedSession(null)}
                          />
                        )}

                        {session.status === "OPEN" && (
                          <Button
                            size="sm"
                            variant="danger"
                            isLoading={
                              closeMutation.isPending &&
                              closeMutation.variables === session.id
                            }
                            disabled={closeMutation.isPending}
                            onClick={() => handleClose(session)}
                          >
                            Close
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Attendance reports</CardTitle>
            <CardDescription>
              Review attendance totals for a selected date range.
            </CardDescription>
          </div>
        </CardHeader>

        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="report-start"
              className="mb-1 block text-sm font-medium"
            >
              Start date
            </label>
            <input
              id="report-start"
              type="date"
              value={reportStart}
              onChange={(event) => setReportStart(event.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="report-end"
              className="mb-1 block text-sm font-medium"
            >
              End date
            </label>
            <input
              id="report-end"
              type="date"
              value={reportEnd}
              min={reportStart || undefined}
              onChange={(event) => setReportEnd(event.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm"
            />
          </div>
        </div>

        {reportQuery.isLoading ? (
          <div className="flex min-h-32 items-center justify-center">
            <Spinner label="Loading attendance report" />
          </div>
        ) : reportQuery.isError ? (
          <div className="rounded-lg bg-red-50 p-4 text-sm text-danger">
            {getApiErrorMessage(
              reportQuery.error,
              "Unable to load attendance report.",
            )}
          </div>
        ) : reports.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-secondary">
            No attendance report data is available for this date range.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-sage/40 text-text-secondary">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Scope</th>
                  <th className="px-4 py-3 font-medium">Zone</th>
                  <th className="px-4 py-3 font-medium">Present</th>
                  <th className="px-4 py-3 font-medium">Absent</th>
                  <th className="px-4 py-3 font-medium">Visitors</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reports.map((report) => (
                  <tr key={report.session_id}>
                    <td className="px-4 py-4">{formatDate(report.date)}</td>
                    <td className="px-4 py-4">
                      {report.scope === "ZONE" ? "Zone" : "Church-wide"}
                    </td>
                    <td className="px-4 py-4">{report.zone ?? "—"}</td>
                    <td className="px-4 py-4">{report.present_count}</td>
                    <td className="px-4 py-4">{report.absent_count}</td>
                    <td className="px-4 py-4">{report.visitor_count}</td>
                    <td className="px-4 py-4">
                      <SessionStatus status={report.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
