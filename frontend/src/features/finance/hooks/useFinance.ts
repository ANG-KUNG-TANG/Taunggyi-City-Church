import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";

import { financeService } from "@/features/finance/services/financeService";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { useState } from "react";
import { assertFinanceSession } from "@/features/finance/services/financeHttp";

import type {
  AuthorizationRequestPayload,
  DonationCreatePayload,
  DonationListFilters,
  DonationUpdatePayload,
  FinancialAdjustmentCreatePayload,
  FinancialAdjustmentUpdatePayload,
  FinancialAuditFilters,
  FinancialCategoryScope,
  FinancialDateRangeFilter,
  FundTransactionCreatePayload,
  FundTransactionListFilters,
  FundTransactionUpdatePayload,
  UUID,
} from "@/features/finance/types/finance.types";

type FinancialAdjustmentFilters = NonNullable<
  Parameters<typeof financeService.getAdjustments>[0]
>;

/* -------------------------------------------------------------------------- */
/* Query keys                                                                 */
/* -------------------------------------------------------------------------- */

// Bind the hook to its render-time session, not the account that happens
// to be active when React Query later executes a request or retry.
function useBoundQuery<T>(options: {
  queryKey: readonly unknown[];
  queryFn: () => Promise<T>;
  enabled?: boolean;
}) {
  const [session] = useState(getAuthSessionVersion);
  return useQuery({
    ...options,
    retry: false,
    queryFn: async ({ signal }) => {
      assertFinanceSession(session);
      const data = await options.queryFn();
      assertFinanceSession(session);
      if (signal.aborted)
        throw new Error("The financial request was cancelled.");
      return data;
    },
  });
}

function useBoundMutation<TData, TVariables>(options: {
  mutationFn: (variables: TVariables) => Promise<TData>;
  onSuccess: (data: TData) => unknown;
}) {
  const [session] = useState(getAuthSessionVersion);
  return useMutation({
    retry: false,
    mutationFn: async (variables: TVariables) => {
      assertFinanceSession(session);
      const data = await options.mutationFn(variables);
      assertFinanceSession(session);
      return data;
    },
    onSuccess: async (data) => {
      assertFinanceSession(session);
      await options.onSuccess(data);
    },
  });
}

export const financeKeys = {
  all: ["finance"] as const,

  donations: () => [...financeKeys.all, "donations"] as const,
  donationList: (params: DonationListFilters) =>
    [...financeKeys.donations(), params] as const,
  donationDetail: (id: UUID) =>
    [...financeKeys.donations(), "detail", id] as const,

  fundTransactions: () => [...financeKeys.all, "fund-transactions"] as const,
  fundTransactionList: (params: FundTransactionListFilters) =>
    [...financeKeys.fundTransactions(), params] as const,
  fundTransactionDetail: (id: UUID) =>
    [...financeKeys.fundTransactions(), "detail", id] as const,

  adjustments: () => [...financeKeys.all, "adjustments"] as const,
  adjustmentList: (params: FinancialAdjustmentFilters) =>
    [...financeKeys.adjustments(), params] as const,
  adjustmentDetail: (id: UUID) =>
    [...financeKeys.adjustments(), "detail", id] as const,

  reports: () => [...financeKeys.all, "reports"] as const,
  summary: (params: FinancialDateRangeFilter) =>
    [...financeKeys.reports(), "summary", params] as const,
  dailyFund: (date: string) =>
    [...financeKeys.reports(), "daily-fund", date] as const,
  dailyDonation: (date: string) =>
    [...financeKeys.reports(), "daily-donation", date] as const,
  monthlyDonations: (year: number, month: number) =>
    [...financeKeys.reports(), "monthly-donations", year, month] as const,
  monthlyIncome: (year: number, month: number) =>
    [...financeKeys.reports(), "monthly-income", year, month] as const,
  pendingAuthorisations: (params: FinancialDateRangeFilter) =>
    [...financeKeys.reports(), "pending-authorisations", params] as const,

  auditHistory: () => [...financeKeys.all, "audit-history"] as const,
  auditList: (params: FinancialAuditFilters) =>
    [...financeKeys.auditHistory(), params] as const,

  categories: (scope?: FinancialCategoryScope) =>
    [...financeKeys.all, "categories", scope ?? "ALL"] as const,
};

/* -------------------------------------------------------------------------- */
/* Cache invalidation                                                         */
/* -------------------------------------------------------------------------- */

function invalidateFinanceQueries(queryClient: QueryClient) {
  return queryClient.invalidateQueries({
    queryKey: financeKeys.all,
  });
}

/* -------------------------------------------------------------------------- */
/* Financial category queries                                                 */
/* -------------------------------------------------------------------------- */

export function useFinancialCategories(scope?: FinancialCategoryScope) {
  return useBoundQuery({
    queryKey: financeKeys.categories(scope),
    queryFn: () => financeService.getFinancialCategories(scope),
  });
}

/* -------------------------------------------------------------------------- */
/* Donation queries                                                           */
/* -------------------------------------------------------------------------- */

export function useDonations(params: DonationListFilters = {}) {
  return useBoundQuery({
    queryKey: financeKeys.donationList(params),
    queryFn: () => financeService.getDonations(params),
  });
}

export function useDonation(id: UUID) {
  return useBoundQuery({
    queryKey: financeKeys.donationDetail(id),
    queryFn: () => financeService.getDonation(id),
    enabled: Boolean(id),
  });
}

/* -------------------------------------------------------------------------- */
/* Donation mutations                                                         */
/* -------------------------------------------------------------------------- */

export function useCreateDonation() {
  const queryClient = useQueryClient();

  return useBoundMutation({
    mutationFn: (payload: DonationCreatePayload) =>
      financeService.createDonation(payload),
    onSuccess: () => invalidateFinanceQueries(queryClient),
  });
}

export function useUpdateDonation() {
  const queryClient = useQueryClient();

  return useBoundMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: UUID;
      payload: DonationUpdatePayload;
    }) => financeService.updateDonation(id, payload),
    onSuccess: (donation) => {
      queryClient.setQueryData(
        financeKeys.donationDetail(donation.id),
        donation,
      );
      return invalidateFinanceQueries(queryClient);
    },
  });
}

export function useAuthoriseDonation() {
  const queryClient = useQueryClient();

  return useBoundMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: UUID;
      payload: AuthorizationRequestPayload;
    }) => financeService.authoriseDonation(id, payload),
    onSuccess: () => invalidateFinanceQueries(queryClient),
  });
}

/* -------------------------------------------------------------------------- */
/* Fund transaction queries                                                   */
/* -------------------------------------------------------------------------- */

export function useFundTransactions(params: FundTransactionListFilters = {}) {
  return useBoundQuery({
    queryKey: financeKeys.fundTransactionList(params),
    queryFn: () => financeService.getFundTransactions(params),
  });
}

export function useFundTransaction(id: UUID) {
  return useBoundQuery({
    queryKey: financeKeys.fundTransactionDetail(id),
    queryFn: () => financeService.getFundTransaction(id),
    enabled: Boolean(id),
  });
}

/* -------------------------------------------------------------------------- */
/* Fund transaction mutations                                                 */
/* -------------------------------------------------------------------------- */

export function useCreateFundTransaction() {
  const queryClient = useQueryClient();

  return useBoundMutation({
    mutationFn: (payload: FundTransactionCreatePayload) =>
      financeService.createFundTransaction(payload),
    onSuccess: () => invalidateFinanceQueries(queryClient),
  });
}

export function useUpdateFundTransaction() {
  const queryClient = useQueryClient();

  return useBoundMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: UUID;
      payload: FundTransactionUpdatePayload;
    }) => financeService.updateFundTransaction(id, payload),
    onSuccess: (transaction) => {
      queryClient.setQueryData(
        financeKeys.fundTransactionDetail(transaction.id),
        transaction,
      );
      return invalidateFinanceQueries(queryClient);
    },
  });
}

export function useAuthoriseFundTransaction() {
  const queryClient = useQueryClient();

  return useBoundMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: UUID;
      payload: AuthorizationRequestPayload;
    }) => financeService.authoriseFundTransaction(id, payload),
    onSuccess: () => invalidateFinanceQueries(queryClient),
  });
}

/* -------------------------------------------------------------------------- */
/* Financial adjustment queries                                               */
/* -------------------------------------------------------------------------- */

export function useFinancialAdjustments(
  params: FinancialAdjustmentFilters = {},
) {
  return useBoundQuery({
    queryKey: financeKeys.adjustmentList(params),
    queryFn: () => financeService.getAdjustments(params),
  });
}

export function useFinancialAdjustment(id: UUID) {
  return useBoundQuery({
    queryKey: financeKeys.adjustmentDetail(id),
    queryFn: () => financeService.getAdjustment(id),
    enabled: Boolean(id),
  });
}

/* -------------------------------------------------------------------------- */
/* Financial adjustment mutations                                             */
/* -------------------------------------------------------------------------- */

export function useCreateFinancialAdjustment() {
  const queryClient = useQueryClient();

  return useBoundMutation({
    mutationFn: (payload: FinancialAdjustmentCreatePayload) =>
      financeService.createAdjustment(payload),
    onSuccess: () => invalidateFinanceQueries(queryClient),
  });
}

export function useUpdateFinancialAdjustment() {
  const queryClient = useQueryClient();

  return useBoundMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: UUID;
      payload: FinancialAdjustmentUpdatePayload;
    }) => financeService.updateAdjustment(id, payload),
    onSuccess: (adjustment) => {
      queryClient.setQueryData(
        financeKeys.adjustmentDetail(adjustment.id),
        adjustment,
      );
      return invalidateFinanceQueries(queryClient);
    },
  });
}

export function useAuthoriseFinancialAdjustment() {
  const queryClient = useQueryClient();

  return useBoundMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: UUID;
      payload: AuthorizationRequestPayload;
    }) => financeService.authoriseAdjustment(id, payload),
    onSuccess: () => invalidateFinanceQueries(queryClient),
  });
}

/* -------------------------------------------------------------------------- */
/* Financial report queries                                                   */
/* -------------------------------------------------------------------------- */

export function useFinancialSummary(params: FinancialDateRangeFilter = {}) {
  return useBoundQuery({
    queryKey: financeKeys.summary(params),
    queryFn: () => financeService.getFinancialSummary(params),
  });
}

export function useDailyFundReport(date: string) {
  return useBoundQuery({
    queryKey: financeKeys.dailyFund(date),
    queryFn: () => financeService.getDailyFundReport(date),
    enabled: Boolean(date),
  });
}

export function useDailyDonationReport(date: string) {
  return useBoundQuery({
    queryKey: financeKeys.dailyDonation(date),
    queryFn: () => financeService.getDailyDonationReport(date),
    enabled: Boolean(date),
  });
}

export function useMonthlyDonationReport(year: number, month: number) {
  return useBoundQuery({
    queryKey: financeKeys.monthlyDonations(year, month),
    queryFn: () => financeService.getMonthlyDonationReport(year, month),
    enabled: year > 0 && month >= 1 && month <= 12,
  });
}

export function useMonthlyIncomeReport(year: number, month: number) {
  return useBoundQuery({
    queryKey: financeKeys.monthlyIncome(year, month),
    queryFn: () => financeService.getMonthlyIncomeReport(year, month),
    enabled: year > 0 && month >= 1 && month <= 12,
  });
}

export function usePendingAuthorisationsReport(
  params: FinancialDateRangeFilter = {},
) {
  return useBoundQuery({
    queryKey: financeKeys.pendingAuthorisations(params),
    queryFn: () => financeService.getPendingAuthorisationsReport(params),
  });
}

/* -------------------------------------------------------------------------- */
/* Financial audit history                                                    */
/* -------------------------------------------------------------------------- */

export { useFinancialAuditHistory } from "@/features/audit/hooks/useAuditReview";
