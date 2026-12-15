import {
  useAttendanceLabels,
  attendanceStatusLabel,
  formatAttendanceDate,
} from "@/features/attendance/i18n/attendanceLabels";
import { useState } from "react";
import { useAuth } from "@/auth/hooks/useAuth";
import { ROLE_CODES } from "@/auth/auth.types";
import { AttendanceCorrectionForm } from "@/features/attendance/components/AttendanceCorrectionForm";
import { VisitorCountCorrectionForm } from "@/features/attendance/components/VisitorCountCorrectionForm";
import type { FormEvent } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

import { useMembers } from "@/features/members/hooks/useMembers";
import type { MemberListItem } from "@/features/members/types/member.types";

import {
  useAttendanceSession,
  useMemberAttendance,
  useRecordMemberAttendance,
  useRecordVisitorCount,
  useVisitorCount,
} from "@/features/attendance/hooks/useAttendance";

import type {
  AttendanceSession,
  MemberAttendanceStatus,
} from "@/features/attendance/types/attendance.types";

interface AttendanceSessionPanelProps {
  session: AttendanceSession;
  onClose: () => void;
}

type DraftStatus = MemberAttendanceStatus | "";

const PAGE_SIZE = 20;

export function AttendanceSessionPanel({
  session,
  onClose,
}: AttendanceSessionPanelProps) {
  const { l, locale, errorMessage, formatNumber, formatMessage } =
    useAttendanceLabels();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Stores only changes made by the user.
  // Saved values are derived directly from the API response.
  const [draftStatuses, setDraftStatuses] = useState<
    Record<string, DraftStatus>
  >({});

  // Keep the visitor input separate from its server-provided initial value.
  const [visitorCountDraft, setVisitorCountDraft] = useState<{
    value: string;
    isDirty: boolean;
  }>({
    value: "",
    isDirty: false,
  });

  const sessionQuery = useAttendanceSession(session.id);
  const activeSession = sessionQuery.data ?? session;

  const membersQuery = useMembers({
    search: search.trim() || undefined,
    zone_id:
      activeSession.scope === "ZONE"
        ? (activeSession.zone ?? undefined)
        : undefined,
    page,
    page_size: PAGE_SIZE,
  });

  const recordsQuery = useMemberAttendance(activeSession.id);
  const visitorCountQuery = useVisitorCount(activeSession.id);

  const recordMutation = useRecordMemberAttendance();
  const visitorMutation = useRecordVisitorCount();

  const members = membersQuery.data?.results ?? [];
  const savedRecords = recordsQuery.data ?? [];

  // Build the saved status lookup directly from query data.
  const savedStatusMap = new Map(
    savedRecords.map((record) => [record.member, record.status]),
  );

  const visitorCountInput = visitorCountDraft.isDirty
    ? visitorCountDraft.value
    : visitorCountQuery.data
      ? String(visitorCountQuery.data.count)
      : "";

  const totalPages = Math.max(
    1,
    Math.ceil((membersQuery.data?.count ?? 0) / PAGE_SIZE),
  );

  const presentCount = savedRecords.filter(
    (record) => record.status === "PRESENT",
  ).length;

  const absentCount = savedRecords.filter(
    (record) => record.status === "ABSENT",
  ).length;

  const canRecord = activeSession.status === "OPEN";
  const correctionRecords = savedRecords.filter(
    (record) => record.session === activeSession.id,
  );
  const canCorrect =
    isAuthenticated &&
    !authLoading &&
    user?.roles.includes(ROLE_CODES.PASTOR) &&
    sessionQuery.data?.id === session.id &&
    sessionQuery.data?.status === "CLOSED" &&
    !sessionQuery.isError &&
    !recordsQuery.isError &&
    !sessionQuery.isLoading &&
    !recordsQuery.isLoading &&
    correctionRecords.length > 0;

  const savedVisitor = visitorCountQuery.data;
  const canCorrectVisitor =
    isAuthenticated &&
    !authLoading &&
    user?.roles.includes(ROLE_CODES.PASTOR) &&
    sessionQuery.data?.id === session.id &&
    sessionQuery.data?.status === "CLOSED" &&
    !sessionQuery.isError &&
    !sessionQuery.isLoading &&
    !visitorCountQuery.isError &&
    !visitorCountQuery.isLoading &&
    savedVisitor?.session === session.id;

  const selectedCount = members.filter((member) => {
    const status =
      draftStatuses[member.id] ?? savedStatusMap.get(member.id) ?? "";

    return status !== "";
  }).length;

  function updateMemberStatus(
    memberId: string,
    status: MemberAttendanceStatus,
  ) {
    setDraftStatuses((current) => ({
      ...current,
      [memberId]: status,
    }));
  }

  function getMemberStatus(member: MemberListItem): DraftStatus {
    return draftStatuses[member.id] ?? savedStatusMap.get(member.id) ?? "";
  }

  function handleRecordAttendance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const records = members.flatMap((member) => {
      const status =
        draftStatuses[member.id] ?? savedStatusMap.get(member.id) ?? "";

      if (!status) {
        return [];
      }

      return [
        {
          member_id: member.id,
          status,
        },
      ];
    });

    if (records.length === 0) {
      return;
    }

    recordMutation.mutate(
      {
        sessionId: activeSession.id,
        payload: { records },
      },
      {
        onSuccess: () => {
          setDraftStatuses({});
        },
      },
    );
  }

  function handleRecordVisitorCount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const count = Number(visitorCountInput);

    if (
      !Number.isInteger(count) ||
      count < 0 ||
      visitorCountInput.trim() === ""
    ) {
      return;
    }

    visitorMutation.mutate(
      {
        sessionId: activeSession.id,
        payload: { count },
      },
      {
        onSuccess: () => {
          setVisitorCountDraft({
            value: "",
            isDirty: false,
          });
        },
      },
    );
  }

  return (
    <Card className="min-w-0 shadow-none" padding="sm">
      <CardHeader className="flex-wrap">
        <div>
          <CardTitle>{l.manageSession}</CardTitle>
          <CardDescription>
            {formatAttendanceDate(activeSession.date, locale)} ·{" "}
            {activeSession.scope === "ZONE"
              ? l.zoneAttendance
              : l.churchAttendance}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={
              activeSession.status === "OPEN"
                ? "success"
                : activeSession.status === "CLOSED"
                  ? "info"
                  : "default"
            }
          >
            {attendanceStatusLabel(activeSession.status, l)}
          </Badge>

          <Button variant="outline" size="sm" onClick={onClose}>
            {l.closePanel}
          </Button>
        </div>
      </CardHeader>

      {sessionQuery.isError && (
        <p
          className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-danger"
          role="alert"
        >
          {errorMessage(sessionQuery.error, l.refreshError)}
        </p>
      )}

      {!canRecord && (
        <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {l.notOpen}
        </div>
      )}

      <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="rounded-lg border border-border bg-sage/40 p-3">
          <p className="text-sm text-text-secondary">{l.recordedMembers}</p>
          <p className="mt-1 text-2xl font-semibold text-text-primary">
            {formatNumber(savedRecords.length)}
          </p>
        </div>

        <div className="rounded-lg border border-green-100 bg-green-50 p-3">
          <p className="text-sm text-green-700">{l.present}</p>
          <p className="mt-1 text-2xl font-semibold text-green-800">
            {formatNumber(presentCount)}
          </p>
        </div>

        <div className="rounded-lg border border-red-100 bg-red-50 p-3">
          <p className="text-sm text-red-700">{l.absent}</p>
          <p className="mt-1 text-2xl font-semibold text-red-800">
            {formatNumber(absentCount)}
          </p>
        </div>
      </div>

      {canCorrect && (
        <AttendanceCorrectionForm
          key={activeSession.id}
          records={correctionRecords}
          members={membersQuery.isError ? [] : members}
          disabled={sessionQuery.isFetching || recordsQuery.isFetching}
        />
      )}

      <div className="mb-3 rounded-lg border border-border p-3">
        <h4 className="font-semibold text-text-primary">{l.visitorCount}</h4>

        <p className="mt-1 text-sm text-text-secondary">
          {l.visitorDescription}
        </p>

        {visitorCountQuery.isLoading ? (
          <div className="mt-4">
            <Spinner label={l.loadingVisitor} />
          </div>
        ) : visitorCountQuery.isError ? (
          <p className="mt-3 text-sm text-danger" role="alert">
            {errorMessage(visitorCountQuery.error, l.loadVisitorError)}
          </p>
        ) : (
          <form
            onSubmit={handleRecordVisitorCount}
            className="mt-3 flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="min-w-0 flex-1 sm:max-w-48">
              <label
                htmlFor="attendance-visitor-count"
                className="mb-1 block text-sm font-medium text-text-primary"
              >
                {l.numberVisitors}
              </label>

              <input
                id="attendance-visitor-count"
                type="number"
                min="0"
                step="1"
                required
                value={visitorCountInput}
                onChange={(event) =>
                  setVisitorCountDraft({
                    value: event.target.value,
                    isDirty: true,
                  })
                }
                disabled={!canRecord || visitorMutation.isPending}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm disabled:bg-sage/40"
              />
            </div>

            {canRecord && (
              <Button
                type="submit"
                isLoading={visitorMutation.isPending}
                disabled={
                  visitorMutation.isPending ||
                  visitorCountInput.trim() === "" ||
                  !Number.isInteger(Number(visitorCountInput)) ||
                  Number(visitorCountInput) < 0
                }
              >
                {l.saveVisitor}
              </Button>
            )}
          </form>
        )}

        {visitorMutation.isError && (
          <p className="mt-3 text-sm text-danger" role="alert">
            {errorMessage(visitorMutation.error, l.saveVisitorError)}
          </p>
        )}

        {visitorMutation.isSuccess && (
          <output className="mt-3 block text-sm text-green-700">
            {l.visitorSaved}
          </output>
        )}
      </div>

      {canCorrectVisitor && savedVisitor && (
        <VisitorCountCorrectionForm
          key={`${session.id}:${savedVisitor.id}`}
          record={savedVisitor}
          disabled={
            sessionQuery.isFetching ||
            visitorCountQuery.isFetching ||
            visitorMutation.isPending
          }
        />
      )}

      <div className="mb-4">
        <h4 className="font-semibold text-text-primary">
          {l.memberAttendance}
        </h4>

        <p className="mt-1 text-sm text-text-secondary">
          {l.memberDescription}
        </p>
      </div>

      <div className="mb-3 max-w-md">
        <label
          htmlFor="attendance-member-search"
          className="mb-1 block text-sm font-medium text-text-primary"
        >
          {l.searchMembers}
        </label>

        <input
          id="attendance-member-search"
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder={l.searchPlaceholder}
          className="w-full rounded-lg border border-border px-3 py-2.5 text-sm"
        />
      </div>

      {recordsQuery.isError && (
        <div
          className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-danger"
          role="alert"
        >
          {errorMessage(recordsQuery.error, l.loadRecordsError)}

          <Button
            size="sm"
            variant="outline"
            className="ml-2"
            onClick={() => recordsQuery.refetch()}
          >
            {l.retry}
          </Button>
        </div>
      )}

      {membersQuery.isLoading || recordsQuery.isLoading ? (
        <div className="flex min-h-40 items-center justify-center">
          <Spinner label={l.loadingMembers} />
        </div>
      ) : membersQuery.isError ? (
        <div
          className="rounded-lg bg-red-50 p-4 text-sm text-danger"
          role="alert"
        >
          {errorMessage(membersQuery.error, l.loadMembersError)}

          <Button
            size="sm"
            variant="outline"
            className="mt-3"
            onClick={() => membersQuery.refetch()}
          >
            {l.retry}
          </Button>
        </div>
      ) : members.length === 0 ? (
        <div className="py-8 text-center text-sm text-text-secondary">
          {l.noMembers}
        </div>
      ) : (
        <form onSubmit={handleRecordAttendance}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-text-secondary">
              {formatMessage(l.membersPage, {
                count: membersQuery.data?.count ?? 0,
                page,
                total: totalPages,
              })}
            </p>

            <p className="text-sm text-text-secondary">
              {formatMessage(l.selectedMembers, {
                selected: selectedCount,
                count: members.length,
              })}
            </p>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table
              aria-label={l.memberAttendance}
              className="w-full min-w-[650px] text-left text-sm"
            >
              <thead>
                <tr className="border-b border-border bg-sage/40 text-text-secondary">
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.member}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.phone}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.attendanceStatus}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {members.map((member) => {
                  const status = getMemberStatus(member);

                  return (
                    <tr key={member.id} className="hover:bg-sage/20">
                      <td className="px-4 py-4">
                        <p className="font-medium text-text-primary">
                          {member.full_name}
                        </p>

                        <p className="mt-1 text-xs text-text-secondary">
                          {member.zone_name}
                        </p>
                      </td>

                      <td className="px-4 py-4 text-text-secondary">
                        {member.phone || "—"}
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant={
                              status === "PRESENT" ? "primary" : "outline"
                            }
                            disabled={!canRecord || recordMutation.isPending}
                            onClick={() =>
                              updateMemberStatus(member.id, "PRESENT")
                            }
                            aria-pressed={status === "PRESENT"}
                          >
                            {l.present}
                          </Button>

                          <Button
                            size="sm"
                            variant={status === "ABSENT" ? "danger" : "outline"}
                            disabled={!canRecord || recordMutation.isPending}
                            onClick={() =>
                              updateMemberStatus(member.id, "ABSENT")
                            }
                            aria-pressed={status === "ABSENT"}
                          >
                            {l.absent}
                          </Button>

                          {!status && (
                            <Badge variant="warning">{l.notRecorded}</Badge>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-col justify-between gap-3 border-t border-border pt-3 sm:flex-row sm:items-center">
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1 || membersQuery.isFetching}
                onClick={() => setPage((current) => current - 1)}
              >
                {l.previous}
              </Button>

              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages || membersQuery.isFetching}
                onClick={() => setPage((current) => current + 1)}
              >
                {l.next}
              </Button>
            </div>

            {canRecord && (
              <Button
                type="submit"
                isLoading={recordMutation.isPending}
                disabled={
                  recordMutation.isPending ||
                  selectedCount === 0 ||
                  membersQuery.isFetching ||
                  recordsQuery.isError
                }
              >
                {formatMessage(l.saveAttendance, { count: selectedCount })}
              </Button>
            )}
          </div>
        </form>
      )}

      {recordMutation.isError && (
        <p
          className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-danger"
          role="alert"
        >
          {errorMessage(recordMutation.error, l.saveAttendanceError)}
        </p>
      )}

      {recordMutation.isSuccess && (
        <output className="mt-4 block rounded-lg bg-green-50 p-3 text-sm text-green-700">
          {l.attendanceSaved}
        </output>
      )}
    </Card>
  );
}
