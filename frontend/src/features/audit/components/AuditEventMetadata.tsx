import { useLanguage } from "@/i18n/useLanguage";
import { auditLabels } from "../i18n/auditLabels";
import type { AuditEvent, AuditMode } from "../types/audit.types";
import { formatAuditTime, labelFor } from "../utils/auditFormatting";

export function AuditEventMetadata({
  event,
  mode,
}: {
  event: AuditEvent;
  mode: AuditMode;
}) {
  const { language, locale } = useLanguage();
  const l = auditLabels[language];
  const fields = [
    [l.eventId, event.id],
    [l.entity_type, labelFor(l.entities, event.entity_type)],
    [l.entity_id, event.entity_id],
    [l.action, labelFor(l.actions, event.action)],
    [l.actor_id, event.actor_id ?? l.unavailable],
    [l.occurred_at, formatAuditTime(event.occurred_at, locale)],
    [l.correlation_id, event.correlation_id ?? l.notRecorded],
  ];
  if (mode === "financial" && "actor_email" in event)
    fields.push([l.actor_email, event.actor_email ?? l.unavailable]);
  return (
    <dl className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
      {fields.map(([label, value]) => (
        <div key={label} className="min-w-0 rounded-lg bg-ivory p-3">
          <dt className="text-xs font-medium text-text-secondary">{label}</dt>
          <dd className="mt-1 whitespace-pre-wrap break-all text-sm text-text-primary">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
