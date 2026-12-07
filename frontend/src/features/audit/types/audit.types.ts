import type { GeneralAuditEvent } from "@/features/administration/types/administration.types";
import type {
  FinancialAuditFilters,
  FinancialAuditRecord,
  FinancialAuthorization,
  PaginatedResponse,
} from "@/features/finance/types/finance.types";

export const AUDIT_ACTIONS = [
  "CREATE",
  "UPDATE",
  "AUTHORISE",
  "REJECT",
  "CORRECT",
  "REVERSE",
  "PUBLISH",
  "ROLE_CHANGE",
] as const;
export const FINANCIAL_ENTITIES = [
  "Donation",
  "FundTransaction",
  "FinancialAdjustment",
] as const;
export type FinancialEntity = (typeof FINANCIAL_ENTITIES)[number];
export type AuditMode = "general" | "financial";
export type AuditFilters = FinancialAuditFilters;
export type AuditMetadata = GeneralAuditEvent & {
  correlation_id: string | null;
};
export type AuditEvent = AuditMetadata | FinancialAuditRecord;
export type AuditResponse = PaginatedResponse<AuditEvent>;
export interface DecisionTarget {
  entity_type: FinancialEntity;
  entity_id: string;
}
export type DecisionResponse = PaginatedResponse<FinancialAuthorization>;
export function isFinancialEntity(value: string): value is FinancialEntity {
  return FINANCIAL_ENTITIES.some((entity) => entity === value);
}
export function isFinancialEvent(
  event: AuditEvent,
): event is FinancialAuditRecord {
  return (
    isFinancialEntity(event.entity_type) &&
    "before_data" in event &&
    "after_data" in event
  );
}
