import { useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { useCorrectMemberAttendance } from "@/features/attendance/hooks/useAttendance";
import {
  attendanceCorrectionLabels,
  correctionErrorMessage,
} from "@/features/attendance/i18n/attendanceCorrectionLabels";
import { attendanceLabels } from "@/features/attendance/i18n/attendanceLabels";
import type {
  MemberAttendance,
  MemberAttendanceStatus,
} from "@/features/attendance/types/attendance.types";
import type { MemberListItem } from "@/features/members/types/member.types";
import { useLanguage } from "@/i18n/useLanguage";

interface AttendanceCorrectionFormProps {
  records: readonly MemberAttendance[];
  members: readonly MemberListItem[];
  disabled: boolean;
}

export function AttendanceCorrectionForm({
  records,
  members,
  disabled,
}: AttendanceCorrectionFormProps) {
  const { language } = useLanguage();
  const l = attendanceCorrectionLabels[language];
  const statusLabels = attendanceLabels[language];
  const [recordId, setRecordId] = useState("");
  const [status, setStatus] = useState<MemberAttendanceStatus | "">("");
  const [reason, setReason] = useState("");
  const mutation = useCorrectMemberAttendance();
  const submitting = useRef(false);
  const id = useId();
  const record = records.find((item) => item.id === recordId);
  const names = new Map(members.map((member) => [member.id, member.full_name]));
  const statusLabel = (value: MemberAttendanceStatus) =>
    value === "PRESENT" ? statusLabels.present : statusLabels.absent;
  const trimmedReason = reason.trim();
  const valid = Boolean(
    record &&
    status &&
    status !== record.status &&
    trimmedReason &&
    [...trimmedReason].length <= 500,
  );
  const busy = disabled || mutation.isPending;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || submitting.current || !valid || !record || !status) return;
    if (!window.confirm(l.confirm)) return;
    submitting.current = true;
    mutation.mutate(
      { recordId: record.id, payload: { status, reason: trimmedReason } },
      {
        onSuccess: () => {
          setRecordId("");
          setStatus("");
          setReason("");
        },
        onSettled: () => {
          submitting.current = false;
        },
      },
    );
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="mb-3 min-w-0 space-y-3 rounded-lg border border-border p-3"
    >
      <div>
        <h4 id={`${id}-title`} className="font-semibold text-text-primary">
          {l.title}
        </h4>
        <p className="mt-1 text-sm text-text-secondary">{l.description}</p>
      </div>
      <form
        noValidate
        onSubmit={submit}
        className="min-w-0 max-w-2xl space-y-3"
      >
        <div>
          <label
            htmlFor={`${id}-record`}
            className="mb-1 block text-sm font-medium"
          >
            {l.record}
          </label>
          <select
            id={`${id}-record`}
            value={recordId}
            disabled={busy}
            aria-describedby={`${id}-record-hint`}
            className="w-full rounded-lg border border-border px-3 py-2 text-sm"
            onChange={(event) => {
              setRecordId(event.target.value);
              setStatus("");
              setReason("");
              mutation.reset();
            }}
          >
            <option value="">{l.chooseRecord}</option>
            {records.map((item) => (
              <option key={item.id} value={item.id}>
                {names.get(item.member) ?? l.memberId} · {item.member} ·{" "}
                {statusLabel(item.status)}
              </option>
            ))}
          </select>
          <p
            id={`${id}-record-hint`}
            className="mt-1 text-xs text-text-secondary"
          >
            {l.memberIdHint}
          </p>
        </div>
        {record && (
          <p className="text-sm text-text-secondary">
            {l.current}: {statusLabel(record.status)}
          </p>
        )}
        <div>
          <label
            htmlFor={`${id}-status`}
            className="mb-1 block text-sm font-medium"
          >
            {l.newStatus}
          </label>
          <select
            id={`${id}-status`}
            value={status}
            disabled={busy || !record}
            className="w-full rounded-lg border border-border px-3 py-2 text-sm"
            onChange={(event) => {
              const next = event.target.value;
              if (next === "" || next === "PRESENT" || next === "ABSENT")
                setStatus(next);
            }}
          >
            <option value="">{l.chooseStatus}</option>
            <option value="PRESENT" disabled={record?.status === "PRESENT"}>
              {statusLabels.present}
            </option>
            <option value="ABSENT" disabled={record?.status === "ABSENT"}>
              {statusLabels.absent}
            </option>
          </select>
        </div>
        <div>
          <label
            htmlFor={`${id}-reason`}
            className="mb-1 block text-sm font-medium"
          >
            {l.reason}
          </label>
          <textarea
            id={`${id}-reason`}
            value={reason}
            disabled={busy || !record}
            required
            maxLength={500}
            rows={3}
            aria-describedby={`${id}-reason-hint`}
            className="w-full rounded-lg border border-border px-3 py-2 text-sm"
            onChange={(event) => setReason(event.target.value)}
          />
          <p
            id={`${id}-reason-hint`}
            className="mt-1 text-xs text-text-secondary"
          >
            {l.reasonHint}
          </p>
        </div>
        <Button
          type="submit"
          isLoading={mutation.isPending}
          disabled={busy || !valid}
        >
          {l.save}
        </Button>
      </form>
      {mutation.isError && (
        <p role="alert" className="text-sm text-danger">
          {correctionErrorMessage(mutation.error, language)}
        </p>
      )}
      {mutation.isSuccess && (
        <output className="block text-sm text-green-700">{l.saved}</output>
      )}
    </section>
  );
}
