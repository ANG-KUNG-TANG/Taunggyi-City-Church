import type { AuditLabels } from "../i18n/auditLabels";
import type { AuditFilters, FinancialEntity } from "../types/audit.types";

// Both the baseline backend TIME_ZONE and audit-date filtering are UTC.
export const AUDIT_TIMEZONE = "UTC";
export function labelFor(labels: Record<string, string>, code: string): string {
  return Object.prototype.hasOwnProperty.call(labels, code)
    ? labels[code]
    : code;
}
export function formatAuditTime(value: string, locale: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return `${new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium", timeZone: AUDIT_TIMEZONE }).format(date)} (${AUDIT_TIMEZONE})`;
}
export function isAuditDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000"))
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
export function formatAuditDate(value: string, locale: string): string {
  return isAuditDate(value)
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeZone: AUDIT_TIMEZONE,
      }).format(new Date(`${value}T00:00:00Z`))
    : value;
}
export function formatExactDecimal(value: string, locale: string): string {
  if (!/^-?\d{1,12}(?:\.\d{1,2})?$/.test(value)) return value;
  const negative = value.startsWith("-");
  const [integer, fraction] = (negative ? value.slice(1) : value).split(".");
  const formatter = new Intl.NumberFormat(locale);
  const parts = formatter.formatToParts(-1.1);
  const minus = parts.find((part) => part.type === "minusSign")?.value ?? "-";
  const separator = parts.find((part) => part.type === "decimal")?.value ?? ".";
  const digit = new Intl.NumberFormat(locale, { useGrouping: false });
  return `${negative ? minus : ""}${formatter.format(BigInt(integer))}${fraction === undefined ? "" : separator + Array.from(fraction, (char) => digit.format(Number(char))).join("")}`;
}

export const FILTER_FIELDS = [
  "entity_type",
  "action",
  "entity_id",
  "actor_id",
  "correlation_id",
  "start_date",
  "end_date",
] as const;
export type FilterField = (typeof FILTER_FIELDS)[number];
export type FilterDraft = Record<FilterField, string>;
export type FilterErrors = Partial<Record<FilterField, string>>;
export const EMPTY_FILTERS: FilterDraft = {
  entity_type: "",
  action: "",
  entity_id: "",
  actor_id: "",
  correlation_id: "",
  start_date: "",
  end_date: "",
};
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validateFilters(
  draft: FilterDraft,
  labels: AuditLabels,
): FilterErrors {
  const errors: FilterErrors = {};
  if (
    draft.entity_type &&
    (!draft.entity_type.trim() || draft.entity_type.length > 80)
  )
    errors.entity_type = labels.invalidEntity;
  for (const field of ["entity_id", "actor_id", "correlation_id"] as const) {
    if (draft[field].trim() && !uuidPattern.test(draft[field].trim()))
      errors[field] = labels.invalidUuid;
  }
  for (const field of ["start_date", "end_date"] as const) {
    if (draft[field] && !isAuditDate(draft[field]))
      errors[field] = labels.invalidDate;
  }
  if (
    !errors.start_date &&
    !errors.end_date &&
    draft.start_date &&
    draft.end_date &&
    draft.start_date > draft.end_date
  )
    errors.end_date = labels.invalidRange;
  return errors;
}
export function buildFilters(draft: FilterDraft): AuditFilters {
  const result: AuditFilters = {};
  for (const field of FILTER_FIELDS) {
    const value = field === "entity_type" ? draft[field] : draft[field].trim();
    if (value.trim()) result[field] = value;
  }
  return result;
}

const sourceFields = [
  "id",
  "transaction_date",
  "amount",
  "currency_code",
  "category_id",
  "status",
] as const;
const snapshotFields = {
  Donation: [...sourceFields, "payment_method", "is_anonymous"],
  FundTransaction: [...sourceFields, "transaction_type"],
  FinancialAdjustment: [
    "id",
    "donation_id",
    "fund_transaction_id",
    "adjustment_type",
    "amount_delta",
    "reason",
    "status",
  ],
} as const;
export type SnapshotField = (typeof snapshotFields)[FinancialEntity][number];
export type SnapshotValue = string | boolean | null;
export type SnapshotRow = {
  field: SnapshotField;
  before: SnapshotValue | undefined;
  after: SnapshotValue | undefined;
  comparison: "changed" | "unchanged" | "unavailableComparison";
};
function readField(
  snapshot: unknown,
  field: SnapshotField,
): SnapshotValue | undefined {
  if (
    snapshot === null ||
    typeof snapshot !== "object" ||
    Array.isArray(snapshot) ||
    !Object.prototype.hasOwnProperty.call(snapshot, field)
  )
    return undefined;
  const value = (snapshot as Record<string, unknown>)[field];
  if (field === "is_anonymous")
    return typeof value === "boolean" ? value : undefined;
  if (
    value === null &&
    (field === "donation_id" || field === "fund_transaction_id")
  )
    return null;
  return typeof value === "string" ? value : undefined;
}
function decimalCanonical(value: string): string {
  if (!/^-?\d{1,12}(?:\.\d{1,2})?$/.test(value)) return value;
  const [integer, fraction = ""] = value.split(".");
  const cents =
    BigInt(integer) * 100n +
    (value.startsWith("-") ? -1n : 1n) * BigInt(fraction.padEnd(2, "0"));
  return cents.toString();
}
export function compareSnapshots(
  entity: FinancialEntity,
  before: unknown,
  after: unknown,
): SnapshotRow[] {
  const rows: SnapshotRow[] = [];
  for (const field of snapshotFields[entity]) {
    const a = readField(before, field);
    const b = readField(after, field);
    if (a === undefined && b === undefined) continue;
    const monetary = field === "amount" || field === "amount_delta";
    const equal =
      monetary && typeof a === "string" && typeof b === "string"
        ? decimalCanonical(a) === decimalCanonical(b)
        : a === b;
    rows.push({
      field,
      before: a,
      after: b,
      comparison:
        a === undefined || b === undefined
          ? "unavailableComparison"
          : equal
            ? "unchanged"
            : "changed",
    });
  }
  return rows;
}
export function formatSnapshotValue(
  field: SnapshotField,
  value: SnapshotValue | undefined,
  labels: AuditLabels,
  locale: string,
): string {
  if (value === undefined) return labels.notRecorded;
  if (value === null) return labels.explicitNull;
  if (typeof value === "boolean") return value ? labels.yes : labels.no;
  if (field === "amount" || field === "amount_delta")
    return formatExactDecimal(value, locale);
  if (field === "transaction_date") return formatAuditDate(value, locale);
  if (
    field === "status" ||
    field === "transaction_type" ||
    field === "adjustment_type"
  )
    return labelFor(labels.values, value);
  return value;
}
