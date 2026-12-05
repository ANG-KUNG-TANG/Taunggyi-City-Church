/**
 * Type definitions for the Taunggyi City Church Finance API.
 * Monetary values are strings to preserve Decimal precision.
 */

export type UUID = string;
export type ISODate = string;
export type ISODateTime = string;
export type DecimalString = string;

export type FinancialStatus = "PENDING" | "AUTHORISED" | "REJECTED";

export type FundTransactionType = "INCOME" | "EXPENSE";

export type AdjustmentType = "CORRECTION" | "REVERSAL";

export type AuthorizationDecision = "AUTHORISE" | "REJECT";
export type FinancialCategoryScope = "DONATION" | "FUND" | "BOTH";


/* -------------------------------------------------------------------------- */
/* Financial records                                                          */
/* -------------------------------------------------------------------------- */

export interface Donation {
  id: UUID;
  transaction_date: ISODate;
  amount: DecimalString;
  currency_code: string;
  category_id: UUID;
  payment_method: string;
  donor_identity: string | null;
  is_anonymous: boolean;
  notes: string | null;
  status: FinancialStatus;
  created_by: UUID;
  created_at: ISODateTime;
  updated_by: UUID;
  updated_at: ISODateTime;
  authorised_by: UUID | null;
  authorised_at: ISODateTime | null;
}

export interface FundTransaction {
  id: UUID;
  transaction_date: ISODate;
  amount: DecimalString;
  currency_code: string;
  category_id: UUID;
  transaction_type: FundTransactionType;
  notes: string | null;
  status: FinancialStatus;
  created_by: UUID;
  created_at: ISODateTime;
  updated_by: UUID;
  updated_at: ISODateTime;
  authorised_by: UUID | null;
  authorised_at: ISODateTime | null;
}

export interface FinancialAdjustment {
  id: UUID;
  donation_id: UUID | null;
  fund_transaction_id: UUID | null;
  adjustment_type: AdjustmentType;
  amount_delta: DecimalString;
  reason: string;
  status: FinancialStatus;
  created_by: UUID;
  created_at: ISODateTime;
  updated_by: UUID | null;
  updated_at: ISODateTime;
}

export interface FinancialAuthorization {
  id: UUID;
  donation_id: UUID | null;
  fund_transaction_id: UUID | null;
  adjustment_id: UUID | null;
  decision: AuthorizationDecision;
  decided_by: UUID;
  decided_at: ISODateTime;
  reason: string | null;
  correlation_id: UUID | null;
}

/* -------------------------------------------------------------------------- */
/* Create and update payloads                                                 */
/* -------------------------------------------------------------------------- */

export interface DonationCreatePayload {
  transaction_date: ISODate;
  amount: DecimalString;
  currency_code: string;
  category_id: UUID;
  payment_method: string;
  donor_identity?: string | null;
  is_anonymous?: boolean;
  notes?: string | null;
}

export type DonationUpdatePayload = Partial<DonationCreatePayload>;

export interface FundTransactionCreatePayload {
  transaction_date: ISODate;
  amount: DecimalString;
  currency_code: string;
  category_id: UUID;
  transaction_type: FundTransactionType;
  notes?: string | null;
}

export type FundTransactionUpdatePayload =
  Partial<FundTransactionCreatePayload>;

export interface FinancialAdjustmentCreatePayload {
  donation_id?: UUID | null;
  fund_transaction_id?: UUID | null;
  adjustment_type: AdjustmentType;
  amount_delta: DecimalString;
  reason: string;
}

export interface FinancialAdjustmentUpdatePayload {
  amount_delta?: DecimalString;
  reason?: string;
}

export interface AuthorizationRequestPayload {
  decision: AuthorizationDecision;
  reason?: string | null;
  correlation_id?: UUID | null;
}

/* -------------------------------------------------------------------------- */
/* List filters                                                               */
/* -------------------------------------------------------------------------- */

export interface FinancialDateRangeFilter {
  start_date?: ISODate;
  end_date?: ISODate;
}

export interface DonationListFilters extends FinancialDateRangeFilter {
  status?: FinancialStatus;
  category_id?: UUID;
}

export interface FundTransactionListFilters extends FinancialDateRangeFilter {
  status?: FinancialStatus;
  category_id?: UUID;
  transaction_type?: FundTransactionType;
}

export interface FinancialAuditFilters extends FinancialDateRangeFilter {
  entity_type?: string;
  entity_id?: UUID;
  actor_id?: UUID;
  action?: string;
  correlation_id?: UUID;
  page?: number;
  page_size?: number;
}

/* -------------------------------------------------------------------------- */
/* Pagination                                                                 */
/* -------------------------------------------------------------------------- */

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/* -------------------------------------------------------------------------- */
/* Financial report records                                                   */
/* -------------------------------------------------------------------------- */

export interface DonationReportItem {
  id: UUID;
  transaction_date: ISODate;
  amount: DecimalString;
  currency_code: string;
  category_id: UUID;
  category_name: string;
  payment_method: string;
  status: FinancialStatus;
  created_at: ISODateTime;
  authorised_at: ISODateTime | null;
}

export interface FundTransactionReportItem {
  id: UUID;
  transaction_date: ISODate;
  amount: DecimalString;
  currency_code: string;
  category_id: UUID;
  category_name: string;
  transaction_type: FundTransactionType;
  status: FinancialStatus;
  created_at: ISODateTime;
  authorised_at: ISODateTime | null;
}

export interface FinancialAdjustmentReportItem {
  id: UUID;
  donation_id: UUID | null;
  fund_transaction_id: UUID | null;
  adjustment_type: AdjustmentType;
  amount_delta: DecimalString;
  status: FinancialStatus;
  created_at: ISODateTime;
}

/* -------------------------------------------------------------------------- */
/* Report aggregation groups                                                  */
/* -------------------------------------------------------------------------- */

export interface DailyFundReportGroup {
  category_id: UUID;
  category_name: string;
  transaction_type: FundTransactionType;
  currency_code: string;
  authorised_total: DecimalString;
  pending_total: DecimalString;
  rejected_total: DecimalString;
  authorised_adjustment_total: DecimalString;
  confirmed_total: DecimalString;
}

export interface DailyDonationReportGroup {
  category_id: UUID;
  category_name: string;
  payment_method: string;
  currency_code: string;
  authorised_total: DecimalString;
  pending_total: DecimalString;
  rejected_total: DecimalString;
  confirmed_total: DecimalString;
  donations: DonationReportItem[];
}

export interface MonthlyDonationReportGroup {
  category_id: UUID;
  category_name: string;
  currency_code: string;
  authorised_total: DecimalString;
  pending_total: DecimalString;
  rejected_total: DecimalString;
  authorised_adjustment_total: DecimalString;
  confirmed_total: DecimalString;
}

export interface MonthlyIncomeReportItem {
  currency_code: string;
  donation_income: DecimalString;
  fund_income: DecimalString;
  total_income: DecimalString;
}

/* -------------------------------------------------------------------------- */
/* Report responses                                                           */
/* -------------------------------------------------------------------------- */

export interface FinancialSummaryTotals {
  donations: Record<string, DecimalString>;
  fund_income: Record<string, DecimalString>;
  fund_expenses: Record<string, DecimalString>;
}

export interface FinancialSummaryResponse {
  start_date: ISODate | null;
  end_date: ISODate | null;
  confirmed: FinancialSummaryTotals;
}

export interface DailyFundReportResponse {
  date: ISODate;
  results: DailyFundReportGroup[];
}

export interface DailyDonationReportResponse {
  date: ISODate;
  results: DailyDonationReportGroup[];
}

export interface MonthlyDonationReportResponse {
  year: number;
  month: number;
  results: MonthlyDonationReportGroup[];
}

export interface MonthlyIncomeReportResponse {
  year: number;
  month: number;
  results: MonthlyIncomeReportItem[];
}

export interface PendingFinancialRecords {
  donations: DonationReportItem[];
  fund_transactions: FundTransactionReportItem[];
  adjustments: FinancialAdjustmentReportItem[];
}

export interface PendingFinancialReportResponse {
  start_date: ISODate | null;
  end_date: ISODate | null;
  pending: PendingFinancialRecords;
}

/* -------------------------------------------------------------------------- */
/* Financial audit history                                                   */
/* -------------------------------------------------------------------------- */

export interface FinancialAuditRecord {
  id: UUID;
  actor_id: UUID | null;
  actor_email: string | null;
  entity_type: string;
  entity_id: UUID;
  action: string;
  before_data: unknown;
  after_data: unknown;
  occurred_at: ISODateTime;
  correlation_id: UUID | null;
}

export interface FinancialCategory {
  id: UUID;
  code: string;
  name: string;
  scope: FinancialCategoryScope;
  description: string | null;
}