import { financeHttp } from "@/features/finance/services/financeHttp";
import { API_ENDPOINTS } from "@/api/endpoints";

import type {
  AuthorizationRequestPayload,
  DailyDonationReportResponse,
  DailyFundReportResponse,
  Donation,
  DonationCreatePayload,
  DonationListFilters,
  DonationUpdatePayload,
  FinancialAdjustment,
  FinancialAdjustmentCreatePayload,
  FinancialAdjustmentUpdatePayload,
  FinancialAuditFilters,
  FinancialAuditRecord,
  FinancialAuthorization,
  FinancialDateRangeFilter,
  FinancialStatus,
  FinancialSummaryResponse,
  FundTransaction,
  FundTransactionCreatePayload,
  FundTransactionListFilters,
  FundTransactionUpdatePayload,
  MonthlyDonationReportResponse,
  MonthlyIncomeReportResponse,
  PaginatedResponse,
  PendingFinancialReportResponse,
  UUID,
  FinancialCategory,
  FinancialCategoryScope,
} from "@/features/finance/types/finance.types";

export const financeService = {
  /* ------------------------------------------------------------------------ */
  /* Donations                                                                */
  /* ------------------------------------------------------------------------ */

  async getDonations(params: DonationListFilters = {}): Promise<Donation[]> {
    const response = await financeHttp.get<Donation[]>(
      API_ENDPOINTS.finance.donations.list,
      { params },
    );

    return response.data;
  },

  async getDonation(id: UUID): Promise<Donation> {
    const response = await financeHttp.get<Donation>(
      API_ENDPOINTS.finance.donations.detail(id),
    );

    return response.data;
  },

  async createDonation(payload: DonationCreatePayload): Promise<Donation> {
    const response = await financeHttp.post<Donation>(
      API_ENDPOINTS.finance.donations.list,
      payload,
    );

    return response.data;
  },

  async updateDonation(
    id: UUID,
    payload: DonationUpdatePayload,
  ): Promise<Donation> {
    const response = await financeHttp.patch<Donation>(
      API_ENDPOINTS.finance.donations.detail(id),
      payload,
    );

    return response.data;
  },

  async authoriseDonation(
    id: UUID,
    payload: AuthorizationRequestPayload,
  ): Promise<FinancialAuthorization> {
    const response = await financeHttp.post<FinancialAuthorization>(
      API_ENDPOINTS.finance.donations.authorise(id),
      payload,
    );

    return response.data;
  },

  /* ------------------------------------------------------------------------ */
  /* Fund transactions                                                        */
  /* ------------------------------------------------------------------------ */

  async getFundTransactions(
    params: FundTransactionListFilters = {},
  ): Promise<FundTransaction[]> {
    const response = await financeHttp.get<FundTransaction[]>(
      API_ENDPOINTS.finance.fundTransactions.list,
      { params },
    );

    return response.data;
  },

  async getFundTransaction(id: UUID): Promise<FundTransaction> {
    const response = await financeHttp.get<FundTransaction>(
      API_ENDPOINTS.finance.fundTransactions.detail(id),
    );

    return response.data;
  },

  async createFundTransaction(
    payload: FundTransactionCreatePayload,
  ): Promise<FundTransaction> {
    const response = await financeHttp.post<FundTransaction>(
      API_ENDPOINTS.finance.fundTransactions.list,
      payload,
    );

    return response.data;
  },

  async updateFundTransaction(
    id: UUID,
    payload: FundTransactionUpdatePayload,
  ): Promise<FundTransaction> {
    const response = await financeHttp.patch<FundTransaction>(
      API_ENDPOINTS.finance.fundTransactions.detail(id),
      payload,
    );

    return response.data;
  },

  async authoriseFundTransaction(
    id: UUID,
    payload: AuthorizationRequestPayload,
  ): Promise<FinancialAuthorization> {
    const response = await financeHttp.post<FinancialAuthorization>(
      API_ENDPOINTS.finance.fundTransactions.authorise(id),
      payload,
    );

    return response.data;
  },

  /* ------------------------------------------------------------------------ */
  /* Financial adjustments                                                    */
  /* ------------------------------------------------------------------------ */

  async getAdjustments(
    params: {
      status?: FinancialStatus;
      adjustment_type?: "CORRECTION" | "REVERSAL";
      donation_id?: UUID;
      fund_transaction_id?: UUID;
    } = {},
  ): Promise<FinancialAdjustment[]> {
    const response = await financeHttp.get<FinancialAdjustment[]>(
      API_ENDPOINTS.finance.adjustments.list,
      { params },
    );

    return response.data;
  },

  async getAdjustment(id: UUID): Promise<FinancialAdjustment> {
    const response = await financeHttp.get<FinancialAdjustment>(
      API_ENDPOINTS.finance.adjustments.detail(id),
    );

    return response.data;
  },

  async createAdjustment(
    payload: FinancialAdjustmentCreatePayload,
  ): Promise<FinancialAdjustment> {
    const response = await financeHttp.post<FinancialAdjustment>(
      API_ENDPOINTS.finance.adjustments.list,
      payload,
    );

    return response.data;
  },

  async updateAdjustment(
    id: UUID,
    payload: FinancialAdjustmentUpdatePayload,
  ): Promise<FinancialAdjustment> {
    const response = await financeHttp.patch<FinancialAdjustment>(
      API_ENDPOINTS.finance.adjustments.detail(id),
      payload,
    );

    return response.data;
  },

  async authoriseAdjustment(
    id: UUID,
    payload: AuthorizationRequestPayload,
  ): Promise<FinancialAuthorization> {
    const response = await financeHttp.post<FinancialAuthorization>(
      API_ENDPOINTS.finance.adjustments.authorise(id),
      payload,
    );

    return response.data;
  },

  /* ------------------------------------------------------------------------ */
  /* Audit history                                                            */
  /* ------------------------------------------------------------------------ */

  async getAuditHistory(
    params: FinancialAuditFilters = {},
  ): Promise<PaginatedResponse<FinancialAuditRecord>> {
    const response = await financeHttp.get<
      PaginatedResponse<FinancialAuditRecord>
    >(API_ENDPOINTS.finance.auditHistory, { params });

    return response.data;
  },

  /* ------------------------------------------------------------------------ */
  /* Financial reports                                                        */
  /* ------------------------------------------------------------------------ */

  async getFinancialSummary(
    params: FinancialDateRangeFilter = {},
  ): Promise<FinancialSummaryResponse> {
    const response = await financeHttp.get<FinancialSummaryResponse>(
      API_ENDPOINTS.finance.reports.summary,
      { params },
    );

    return response.data;
  },

  async getDailyFundReport(date: string): Promise<DailyFundReportResponse> {
    const response = await financeHttp.get<DailyFundReportResponse>(
      API_ENDPOINTS.finance.reports.dailyFunds,
      { params: { date } },
    );

    return response.data;
  },

  async getDailyDonationReport(
    date: string,
  ): Promise<DailyDonationReportResponse> {
    const response = await financeHttp.get<DailyDonationReportResponse>(
      API_ENDPOINTS.finance.reports.dailyDonations,
      { params: { date } },
    );

    return response.data;
  },

  async getMonthlyDonationReport(
    year: number,
    month: number,
  ): Promise<MonthlyDonationReportResponse> {
    const response = await financeHttp.get<MonthlyDonationReportResponse>(
      API_ENDPOINTS.finance.reports.monthlyDonations,
      { params: { year, month } },
    );

    return response.data;
  },

  async getMonthlyIncomeReport(
    year: number,
    month: number,
  ): Promise<MonthlyIncomeReportResponse> {
    const response = await financeHttp.get<MonthlyIncomeReportResponse>(
      API_ENDPOINTS.finance.reports.monthlyIncome,
      { params: { year, month } },
    );

    return response.data;
  },

  async getPendingAuthorisationsReport(
    params: FinancialDateRangeFilter = {},
  ): Promise<PendingFinancialReportResponse> {
    const response = await financeHttp.get<PendingFinancialReportResponse>(
      API_ENDPOINTS.finance.reports.pendingAuthorisations,
      { params },
    );

    return response.data;
  },

  /* ------------------------------------------------------------------------ */
  /* Financial categories                                                     */
  /* ------------------------------------------------------------------------ */

  async getFinancialCategories(
    scope?: FinancialCategoryScope,
  ): Promise<FinancialCategory[]> {
    const response = await financeHttp.get<FinancialCategory[]>(
      API_ENDPOINTS.finance.categories,
      {
        params: scope ? { scope } : undefined,
      },
    );

    return response.data;
  },
};
