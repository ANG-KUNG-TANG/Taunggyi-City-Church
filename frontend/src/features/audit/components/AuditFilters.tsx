import { useId, useState } from "react";
import type { FormEvent } from "react";
import { useLanguage } from "@/i18n/useLanguage";
import { auditLabels } from "../i18n/auditLabels";
import { AUDIT_ACTIONS, FINANCIAL_ENTITIES } from "../types/audit.types";
import type { AuditFilters as Filters, AuditMode } from "../types/audit.types";
import {
  buildFilters,
  EMPTY_FILTERS,
  labelFor,
  validateFilters,
} from "../utils/auditFormatting";
import type { FilterDraft, FilterField } from "../utils/auditFormatting";

const inputClass =
  "w-full min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-text-primary focus-visible:outline-2 focus-visible:outline-primary";
export const auditButtonClass =
  "rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50";

export function AuditFilters({
  mode,
  onApply,
}: {
  mode: AuditMode;
  onApply: (filters: Filters) => void;
}) {
  const { language } = useLanguage();
  const labels = auditLabels[language];
  const id = useId();
  const [draft, setDraft] = useState<FilterDraft>({ ...EMPTY_FILTERS });
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validateFilters(draft, labels) : {};
  function update(field: FilterField, value: string) {
    setDraft((old) => ({ ...old, [field]: value }));
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateFilters(draft, labels)).length === 0)
      onApply(buildFilters(draft));
  }
  function reset() {
    setDraft({ ...EMPTY_FILTERS });
    setSubmitted(false);
    onApply({});
  }
  function input(field: FilterField, type = "text") {
    return (
      <div key={field} className="min-w-0 space-y-1">
        <label
          className="block text-sm font-medium text-primary"
          htmlFor={`${id}-${field}`}
        >
          {labels[field]}
        </label>
        <input
          id={`${id}-${field}`}
          type={type}
          className={inputClass}
          value={draft[field]}
          onChange={(event) => update(field, event.target.value)}
          aria-invalid={Boolean(errors[field])}
          aria-describedby={errors[field] ? `${id}-${field}-error` : undefined}
          autoComplete="off"
        />
        {errors[field] && (
          <p
            id={`${id}-${field}-error`}
            role="alert"
            className="text-sm text-red-700"
          >
            {errors[field]}
          </p>
        )}
      </div>
    );
  }
  return (
    <form
      noValidate
      onSubmit={submit}
      aria-label={labels.filters}
      className="space-y-4 rounded-xl border border-border bg-white p-5"
    >
      <h2 className="text-lg font-semibold text-primary">{labels.filters}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {mode === "general" ? (
          input("entity_type")
        ) : (
          <div className="min-w-0 space-y-1">
            <label
              htmlFor={`${id}-entity`}
              className="block text-sm font-medium text-primary"
            >
              {labels.entity_type}
            </label>
            <select
              id={`${id}-entity`}
              className={inputClass}
              value={draft.entity_type}
              onChange={(event) => update("entity_type", event.target.value)}
            >
              <option value="">{labels.all}</option>
              {FINANCIAL_ENTITIES.map((entity) => (
                <option key={entity} value={entity}>
                  {labelFor(labels.entities, entity)}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="min-w-0 space-y-1">
          <label
            htmlFor={`${id}-action`}
            className="block text-sm font-medium text-primary"
          >
            {labels.action}
          </label>
          <select
            id={`${id}-action`}
            className={inputClass}
            value={draft.action}
            onChange={(event) => update("action", event.target.value)}
          >
            <option value="">{labels.all}</option>
            {AUDIT_ACTIONS.map((action) => (
              <option key={action} value={action}>
                {labelFor(labels.actions, action)}
              </option>
            ))}
          </select>
        </div>
        {input("actor_id")}
        {input("entity_id")}
        {input("correlation_id")}
        {input("start_date", "date")}
        {input("end_date", "date")}
      </div>
      <p className="text-xs text-text-secondary">{labels.timezone}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={auditButtonClass} onClick={reset}>
          {labels.reset}
        </button>
        <button
          type="submit"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-primary"
        >
          {labels.apply}
        </button>
      </div>
    </form>
  );
}
