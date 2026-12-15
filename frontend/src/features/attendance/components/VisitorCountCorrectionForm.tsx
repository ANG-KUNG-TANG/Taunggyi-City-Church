import { useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { useCorrectVisitorCount } from "@/features/attendance/hooks/useAttendance";
import {
  visitorCorrectionLabels,
  visitorCorrectionErrorMessage,
} from "@/features/attendance/i18n/visitorCorrectionLabels";
import type { VisitorCount } from "@/features/attendance/types/attendance.types";
import { useLanguage } from "@/i18n/useLanguage";

interface Props {
  record: VisitorCount;
  disabled: boolean;
}

export function VisitorCountCorrectionForm({ record, disabled }: Props) {
  const { language, locale } = useLanguage();
  const l = visitorCorrectionLabels[language];
  const [draft, setDraft] = useState("");
  const [reason, setReason] = useState("");
  const mutation = useCorrectVisitorCount();
  const submitting = useRef(false);
  const id = useId();
  const count = Number(draft);
  const trimmedReason = reason.trim();
  const valid =
    draft.trim() !== "" &&
    Number.isInteger(count) &&
    count >= 0 &&
    count <= 2147483647 &&
    count !== record.count &&
    trimmedReason !== "" &&
    [...trimmedReason].length <= 500;
  const busy = disabled || mutation.isPending;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || submitting.current || !valid) return;
    if (!window.confirm(l.confirm)) return;
    submitting.current = true;
    mutation.mutate(
      { sessionId: record.session, payload: { count, reason: trimmedReason } },
      {
        onSuccess: () => {
          setDraft("");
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
      <p className="text-sm text-text-secondary">
        {l.current}: {new Intl.NumberFormat(locale).format(record.count)}
      </p>
      <form
        noValidate
        onSubmit={submit}
        className="min-w-0 max-w-2xl space-y-3"
      >
        <div>
          <label
            htmlFor={`${id}-count`}
            className="mb-1 block text-sm font-medium"
          >
            {l.count}
          </label>
          <input
            id={`${id}-count`}
            type="number"
            min={0}
            max={2147483647}
            step={1}
            required
            value={draft}
            disabled={busy}
            aria-describedby={`${id}-count-hint`}
            className="w-full rounded-lg border border-border px-3 py-2 text-sm"
            onChange={(event) => {
              setDraft(event.target.value);
              mutation.reset();
            }}
          />
          <p
            id={`${id}-count-hint`}
            className="mt-1 text-xs text-text-secondary"
          >
            {l.countHint}
          </p>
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
            disabled={busy}
            required
            maxLength={500}
            rows={3}
            aria-describedby={`${id}-reason-hint`}
            className="w-full rounded-lg border border-border px-3 py-2 text-sm"
            onChange={(event) => {
              setReason(event.target.value);
              mutation.reset();
            }}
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
          {visitorCorrectionErrorMessage(mutation.error, language)}
        </p>
      )}
      {mutation.isSuccess && (
        <output className="block text-sm text-green-700">{l.saved}</output>
      )}
    </section>
  );
}
