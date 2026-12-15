import {
  useAttendanceLabels,
  attendanceStatusLabel,
  formatAttendanceDate,
  formatAttendanceTime,
} from "@/features/attendance/i18n/attendanceLabels";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/auth/hooks/useAuth";
import { ROLE_CODES } from "@/auth/auth.types";
import { hasRole } from "@/permissions/roleAccess";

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
import { usePublicActivities } from "@/features/activities/hooks/useActivities";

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

function localToday() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function SessionStatus({ status }: { status: AttendanceSessionStatus }) {
  const { l } = useAttendanceLabels();
  return (
    <Badge variant={statusVariants[status]}>
      {attendanceStatusLabel(status, l)}
    </Badge>
  );
}

export function AttendanceManagementPage() {
  const { l, locale, errorMessage, formatNumber } = useAttendanceLabels();
  const { user } = useAuth();
  const canCreateChurchWide = hasRole(user, [ROLE_CODES.PASTOR]);
  const zonesQuery = useZones();
  const activitiesQuery = usePublicActivities();

  const [requestedScope, setScope] = useState<AttendanceScope>("ZONE");
  const scope: AttendanceScope = canCreateChurchWide ? requestedScope : "ZONE";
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
  const panelRef = useRef<HTMLElement>(null);
  const panelTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (selectedSession && panelRef.current) {
      panelRef.current.focus({ preventScroll: true });
      panelRef.current.scrollIntoView?.({ block: "start", behavior: "auto" });
    }
  }, [selectedSession]);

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

    if (scope === "CHURCH_WIDE" && !canCreateChurchWide) return;
    if (
      scope === "ZONE" &&
      (zonesQuery.isError || !activeZones.some((zone) => zone.id === zoneId))
    )
      return;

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
          setStatusFilter("");
          setZoneFilter(scope === "ZONE" ? zoneId : "");
          setActivityId("");
          setZoneId("");
        },
      },
    );
  }

  function handleOpen(session: AttendanceSession) {
    if (window.confirm(l.openConfirm)) {
      openMutation.mutate(session.id);
    }
  }

  function handleClose(session: AttendanceSession) {
    if (window.confirm(l.closeConfirm)) {
      closeMutation.mutate(session.id);
    }
  }

  const mutationError =
    createMutation.error || openMutation.error || closeMutation.error;

  return (
    <div className="min-w-0 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">{l.management}</h1>
        <p className="mt-1 text-sm text-text-secondary">{l.description}</p>
      </div>

      {mutationError && (
        <div
          className="rounded-lg border border-red-200 bg-red-50 p-4"
          role="alert"
        >
          <p className="text-sm text-danger">
            {errorMessage(mutationError, l.operationError)}
          </p>
        </div>
      )}

      <Card className="min-w-0 shadow-none" padding="sm">
        <CardHeader>
          <div>
            <CardTitle>{l.createHeading}</CardTitle>
            <CardDescription>{l.createDescription}</CardDescription>
          </div>
        </CardHeader>

        <form
          onSubmit={handleCreateSession}
          className="min-w-0 max-w-3xl space-y-3"
        >
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="attendance-date"
                className="mb-1 block text-sm font-medium"
              >
                {l.sessionDate}
              </label>
              <input
                id="attendance-date"
                type="date"
                required
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="min-w-0 w-full rounded-lg border border-border px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="attendance-time"
                className="mb-1 block text-sm font-medium"
              >
                {l.startTime}
              </label>
              <input
                id="attendance-time"
                type="time"
                required
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                className="min-w-0 w-full rounded-lg border border-border px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="attendance-scope"
                className="mb-1 block text-sm font-medium"
              >
                {l.attendanceScope}
              </label>
              <select
                id="attendance-scope"
                value={scope}
                onChange={(event) => {
                  setScope(
                    canCreateChurchWide && event.target.value === "CHURCH_WIDE"
                      ? "CHURCH_WIDE"
                      : "ZONE",
                  );
                  setZoneId("");
                }}
                className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
              >
                <option value="ZONE">{l.zone}</option>
                {canCreateChurchWide && (
                  <option value="CHURCH_WIDE">{l.churchWide}</option>
                )}
              </select>
            </div>

            {scope === "ZONE" && (
              <div>
                <label
                  htmlFor="attendance-zone"
                  className="mb-1 block text-sm font-medium"
                >
                  {l.zone}
                </label>
                <select
                  id="attendance-zone"
                  required
                  value={zoneId}
                  onChange={(event) => setZoneId(event.target.value)}
                  className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
                >
                  <option value="">{l.selectZone}</option>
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
                {l.relatedActivity}
              </label>
              <select
                id="attendance-activity"
                value={activityId}
                onChange={(event) => setActivityId(event.target.value)}
                className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
              >
                <option value="">{l.noActivity}</option>
                {activities.map((activity) => (
                  <option key={activity.id} value={activity.id}>
                    {activity.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {zonesQuery.isError && (
            <p className="text-sm text-danger" role="alert">
              {errorMessage(zonesQuery.error, l.loadZonesError)}
            </p>
          )}
          {activitiesQuery.isError && (
            <output className="block text-sm text-text-secondary">
              {errorMessage(activitiesQuery.error, l.loadActivitiesError)}
            </output>
          )}

          <div className="flex justify-end">
            <Button
              type="submit"
              isLoading={createMutation.isPending}
              disabled={
                (scope === "ZONE" &&
                  (zonesQuery.isError ||
                    !activeZones.some((zone) => zone.id === zoneId))) ||
                zonesQuery.isLoading ||
                createMutation.isPending
              }
            >
              {l.createSession}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="min-w-0 shadow-none" padding="sm">
        <CardHeader>
          <div>
            <CardTitle>{l.sessions}</CardTitle>
            <CardDescription>{l.sessionsDescription}</CardDescription>
          </div>
        </CardHeader>

        <div className="mb-3 grid min-w-0 max-w-2xl gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="session-status-filter"
              className="mb-1 block text-sm font-medium"
            >
              {l.filterStatus}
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
              <option value="">{l.allStatuses}</option>
              <option value="DRAFT">{l.draft}</option>
              <option value="OPEN">{l.openStatus}</option>
              <option value="CLOSED">{l.closed}</option>
              <option value="ARCHIVED">{l.archived}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="session-zone-filter"
              className="mb-1 block text-sm font-medium"
            >
              {l.filterZone}
            </label>
            <select
              id="session-zone-filter"
              value={zoneFilter}
              onChange={(event) => setZoneFilter(event.target.value)}
              className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
            >
              <option value="">{l.allZones}</option>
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
            <Spinner size="lg" label={l.loadingSessions} />
          </div>
        ) : sessionsQuery.isError ? (
          <div
            className="rounded-lg bg-red-50 p-4 text-sm text-danger"
            role="alert"
          >
            {errorMessage(sessionsQuery.error, l.loadSessionsError)}
            <Button
              className="mt-3"
              size="sm"
              variant="outline"
              onClick={() => sessionsQuery.refetch()}
            >
              {l.retry}
            </Button>
          </div>
        ) : sessions.length === 0 ? (
          <div className="py-10 text-center">
            <p className="font-medium text-text-primary">{l.noSessions}</p>
            <p className="mt-1 text-sm text-text-secondary">{l.beginSession}</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table
              aria-label={l.sessions}
              className="w-full min-w-[850px] text-left text-sm"
            >
              <thead>
                <tr className="border-b border-border bg-sage/40 text-text-secondary">
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.date}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.time}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.scope}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.zone}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.status}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.actions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sessions.map((session) => (
                  <tr key={session.id} className="hover:bg-sage/20">
                    <td className="px-4 py-4">
                      {formatAttendanceDate(session.date, locale)}
                    </td>
                    <td className="px-4 py-4">
                      {formatAttendanceTime(session.start_time, locale)}
                    </td>
                    <td className="px-4 py-4">
                      {session.scope === "ZONE" ? l.zone : l.churchWide}
                    </td>
                    <td className="px-4 py-4">
                      {session.zone
                        ? (zoneNames.get(session.zone) ?? l.unknownZone)
                        : "—"}
                    </td>
                    <td className="px-4 py-4">
                      <SessionStatus status={session.status} />
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          aria-expanded={selectedSession?.id === session.id}
                          aria-controls={
                            selectedSession?.id === session.id
                              ? "attendance-recording-panel"
                              : undefined
                          }
                          onClick={(event) => {
                            panelTriggerRef.current = event.currentTarget;
                            if (
                              selectedSession?.id === session.id &&
                              panelRef.current
                            ) {
                              panelRef.current.focus({ preventScroll: true });
                              panelRef.current.scrollIntoView?.({
                                block: "start",
                                behavior: "auto",
                              });
                            } else {
                              setSelectedSession(session);
                            }
                          }}
                        >
                          {l.manageAttendance}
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
                            {l.open}
                          </Button>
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
                            {l.close}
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

      {selectedSession && (
        <section
          id="attendance-recording-panel"
          ref={panelRef}
          aria-label={l.manageSession}
          tabIndex={-1}
          className="min-w-0 scroll-mt-24 focus-visible:outline-2 focus-visible:outline-primary"
        >
          <AttendanceSessionPanel
            key={selectedSession.id}
            session={selectedSession}
            onClose={() => {
              setSelectedSession(null);
              if (panelTriggerRef.current?.isConnected) {
                panelTriggerRef.current.focus();
              }
            }}
          />
        </section>
      )}

      <Card className="min-w-0 shadow-none" padding="sm">
        <CardHeader>
          <div>
            <CardTitle>{l.reports}</CardTitle>
            <CardDescription>{l.reportsDescription}</CardDescription>
          </div>
        </CardHeader>

        <div className="mb-3 grid min-w-0 max-w-2xl gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="report-start"
              className="mb-1 block text-sm font-medium"
            >
              {l.startDate}
            </label>
            <input
              id="report-start"
              type="date"
              value={reportStart}
              onChange={(event) => setReportStart(event.target.value)}
              className="min-w-0 w-full rounded-lg border border-border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="report-end"
              className="mb-1 block text-sm font-medium"
            >
              {l.endDate}
            </label>
            <input
              id="report-end"
              type="date"
              value={reportEnd}
              min={reportStart || undefined}
              onChange={(event) => setReportEnd(event.target.value)}
              className="min-w-0 w-full rounded-lg border border-border px-3 py-2 text-sm"
            />
          </div>
        </div>

        {reportQuery.isLoading ? (
          <div className="flex min-h-32 items-center justify-center">
            <Spinner label={l.loadingReport} />
          </div>
        ) : reportQuery.isError ? (
          <div
            className="rounded-lg bg-red-50 p-4 text-sm text-danger"
            role="alert"
          >
            {errorMessage(reportQuery.error, l.loadReportError)}
          </div>
        ) : reports.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-secondary">
            {l.noReport}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table
              aria-label={l.reports}
              className="w-full min-w-[750px] text-left text-sm"
            >
              <thead>
                <tr className="border-b border-border bg-sage/40 text-text-secondary">
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.date}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.scope}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.zone}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.present}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.absent}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.visitors}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.status}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reports.map((report) => (
                  <tr key={report.session_id}>
                    <td className="px-4 py-4">
                      {formatAttendanceDate(report.date, locale)}
                    </td>
                    <td className="px-4 py-4">
                      {report.scope === "ZONE" ? l.zone : l.churchWide}
                    </td>
                    <td className="px-4 py-4">{report.zone ?? "—"}</td>
                    <td className="px-4 py-4">
                      {formatNumber(report.present_count)}
                    </td>
                    <td className="px-4 py-4">
                      {formatNumber(report.absent_count)}
                    </td>
                    <td className="px-4 py-4">
                      {formatNumber(report.visitor_count)}
                    </td>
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
