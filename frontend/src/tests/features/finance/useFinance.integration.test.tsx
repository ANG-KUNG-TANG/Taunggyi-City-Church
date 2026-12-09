import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import {
  financeKeys,
  useAuthoriseDonation,
  useAuthoriseFinancialAdjustment,
  useAuthoriseFundTransaction,
  useCreateDonation,
  useCreateFinancialAdjustment,
  useCreateFundTransaction,
  useDailyDonationReport,
  useDailyFundReport,
  useDonation,
  useDonations,
  useFinancialAdjustment,
  useFinancialAdjustments,
  useFinancialCategories,
  useFinancialSummary,
  useFundTransaction,
  useFundTransactions,
  useMonthlyDonationReport,
  useMonthlyIncomeReport,
  usePendingAuthorisationsReport,
  useUpdateDonation,
  useUpdateFinancialAdjustment,
  useUpdateFundTransaction,
} from "@/features/finance/hooks/useFinance";

function expectBoundGet(spy: unknown, url: string, config?: object) {
  expect(spy).toHaveBeenCalledWith(url, {
    ...config,
    expectedAuthSessionVersion: getAuthSessionVersion(),
  });
}

function expectBoundWrite(spy: unknown, url: string, payload: object) {
  expect(spy).toHaveBeenCalledExactlyOnceWith(url, payload, {
    expectedAuthSessionVersion: getAuthSessionVersion(),
  });
}

const id = "11111111-1111-4111-8111-111111111111";
const category_id = "22222222-2222-4222-8222-222222222222";
const date = "2026-12-09";
const range = { start_date: "2026-12-01", end_date: date };
const donation = {
  transaction_date: date,
  category_id,
  amount: "100.01",
  currency_code: "MMK",
  payment_method: "Cash",
} as const;
const fund = {
  transaction_date: date,
  category_id,
  amount: "12.34",
  currency_code: "USD",
  transaction_type: "INCOME",
} as const;
const adjustment = {
  donation_id: id,
  adjustment_type: "CORRECTION",
  amount_delta: "-0.01",
  reason: "Verified correction",
} as const;
const decision = { decision: "AUTHORISE" } as const;
const amountUpdate = { amount: "25.01" };
const adjustmentUpdate = { amount_delta: "-0.02", reason: "Updated reason" };

let client: QueryClient;
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
beforeEach(() => {
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});

function useMutations() {
  return {
    createDonation: useCreateDonation(),
    updateDonation: useUpdateDonation(),
    decideDonation: useAuthoriseDonation(),
    createFund: useCreateFundTransaction(),
    updateFund: useUpdateFundTransaction(),
    decideFund: useAuthoriseFundTransaction(),
    createAdjustment: useCreateFinancialAdjustment(),
    updateAdjustment: useUpdateFinancialAdjustment(),
    decideAdjustment: useAuthoriseFinancialAdjustment(),
  };
}

type Mutations = ReturnType<typeof useMutations>;
const mutations: {
  name: string;
  method: "post" | "patch";
  url: string;
  payload: object;
  run: (hooks: Mutations) => Promise<unknown>;
  detail?: readonly unknown[];
}[] = [
  {
    name: "create donation",
    method: "post",
    url: "/finance/donations/",
    payload: donation,
    run: (h) => h.createDonation.mutateAsync(donation),
  },
  {
    name: "update donation",
    method: "patch",
    url: `/finance/donations/${id}/`,
    payload: amountUpdate,
    run: (h) => h.updateDonation.mutateAsync({ id, payload: amountUpdate }),
    detail: financeKeys.donationDetail(id),
  },
  {
    name: "authorise donation",
    method: "post",
    url: `/finance/donations/${id}/authorise/`,
    payload: decision,
    run: (h) => h.decideDonation.mutateAsync({ id, payload: decision }),
  },
  {
    name: "create fund",
    method: "post",
    url: "/finance/fund-transactions/",
    payload: fund,
    run: (h) => h.createFund.mutateAsync(fund),
  },
  {
    name: "update fund",
    method: "patch",
    url: `/finance/fund-transactions/${id}/`,
    payload: amountUpdate,
    run: (h) => h.updateFund.mutateAsync({ id, payload: amountUpdate }),
    detail: financeKeys.fundTransactionDetail(id),
  },
  {
    name: "authorise fund",
    method: "post",
    url: `/finance/fund-transactions/${id}/authorise/`,
    payload: decision,
    run: (h) => h.decideFund.mutateAsync({ id, payload: decision }),
  },
  {
    name: "create adjustment",
    method: "post",
    url: "/finance/adjustments/",
    payload: adjustment,
    run: (h) => h.createAdjustment.mutateAsync(adjustment),
  },
  {
    name: "update adjustment",
    method: "patch",
    url: `/finance/adjustments/${id}/`,
    payload: adjustmentUpdate,
    run: (h) =>
      h.updateAdjustment.mutateAsync({ id, payload: adjustmentUpdate }),
    detail: financeKeys.adjustmentDetail(id),
  },
  {
    name: "authorise adjustment",
    method: "post",
    url: `/finance/adjustments/${id}/authorise/`,
    payload: decision,
    run: (h) => h.decideAdjustment.mutateAsync({ id, payload: decision }),
  },
];

describe("Finance hook and HTTP integration", () => {
  it("loads distinct record lists, details, and categories using the real finance service", async () => {
    const data = { id, amount: "100.01", currency_code: "MMK" };
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data });
    const donationFilters = { status: "AUTHORISED", ...range } as const;
    const fundFilters = { transaction_type: "INCOME", ...range } as const;
    const adjustmentFilters = { donation_id: id };
    const { result } = renderHook(
      () => ({
        donations: useDonations(donationFilters),
        donation: useDonation(id),
        funds: useFundTransactions(fundFilters),
        fund: useFundTransaction(id),
        adjustments: useFinancialAdjustments(adjustmentFilters),
        adjustment: useFinancialAdjustment(id),
        categories: useFinancialCategories("FUND"),
      }),
      { wrapper: Wrapper },
    );
    await waitFor(() =>
      expect(Object.values(result.current).every((q) => q.isSuccess)).toBe(
        true,
      ),
    );
    expect(get).toHaveBeenCalledTimes(7);
    expectBoundGet(get, "/finance/donations/", {
      params: donationFilters,
    });
    expectBoundGet(get, `/finance/donations/${id}/`);
    expectBoundGet(get, "/finance/fund-transactions/", {
      params: fundFilters,
    });
    expectBoundGet(get, `/finance/fund-transactions/${id}/`);
    expectBoundGet(get, "/finance/adjustments/", {
      params: adjustmentFilters,
    });
    expectBoundGet(get, `/finance/adjustments/${id}/`);
    expectBoundGet(get, "/finance/categories/", {
      params: { scope: "FUND" },
    });
    expect(client.getQueryData(financeKeys.donationDetail(id))).toEqual(data);
    expect(client.getQueryData(financeKeys.fundTransactionDetail(id))).toEqual(
      data,
    );
    expect(client.getQueryData(financeKeys.adjustmentDetail(id))).toEqual(data);
  });

  it("loads all report queries and keeps their cache keys independent", async () => {
    const data = {
      results: [
        { confirmed_total: "9999999999999999.30", currency_code: "MMK" },
      ],
    };
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data });
    const { result } = renderHook(
      () => ({
        summary: useFinancialSummary(range),
        dailyFund: useDailyFundReport(date),
        dailyDonation: useDailyDonationReport(date),
        monthlyDonation: useMonthlyDonationReport(2026, 12),
        monthlyIncome: useMonthlyIncomeReport(2026, 12),
        pending: usePendingAuthorisationsReport(range),
      }),
      { wrapper: Wrapper },
    );
    await waitFor(() =>
      expect(Object.values(result.current).every((q) => q.isSuccess)).toBe(
        true,
      ),
    );
    expect(get).toHaveBeenCalledTimes(6);
    expectBoundGet(get, "/finance/reports/summary/", {
      params: range,
    });
    expectBoundGet(get, "/finance/reports/daily-funds/", {
      params: { date },
    });
    expectBoundGet(get, "/finance/reports/daily-donations/", {
      params: { date },
    });
    expectBoundGet(get, "/finance/reports/monthly-donations/", {
      params: { year: 2026, month: 12 },
    });
    expectBoundGet(get, "/finance/reports/monthly-income/", {
      params: { year: 2026, month: 12 },
    });
    expectBoundGet(get, "/finance/reports/pending-authorisations/", {
      params: range,
    });
    expect(
      client.getQueryCache().findAll({ queryKey: ["finance", "reports"] }),
    ).toHaveLength(6);
    expect(client.getQueryData(financeKeys.dailyFund(date))).toEqual(data);
  });

  it("does not request empty record identifiers or incomplete report periods", () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data: [] });
    const { result } = renderHook(
      () => ({
        donation: useDonation(""),
        fund: useFundTransaction(""),
        adjustment: useFinancialAdjustment(""),
        dailyFund: useDailyFundReport(""),
        dailyDonation: useDailyDonationReport(""),
        monthlyDonation: useMonthlyDonationReport(0, 12),
        monthlyIncome: useMonthlyIncomeReport(2026, 13),
      }),
      { wrapper: Wrapper },
    );
    expect(
      Object.values(result.current).every(
        (q) => q.fetchStatus === "idle" && q.data === undefined,
      ),
    ).toBe(true);
    expect(get).not.toHaveBeenCalled();
  });

  it("uses a distinct query for a changed date and reuses the previous cached date", async () => {
    const first = { date, results: [] };
    const second = { date: "2026-12-10", results: [] };
    const get = vi
      .spyOn(apiClient, "get")
      .mockResolvedValueOnce({ data: first })
      .mockResolvedValueOnce({ data: second });
    const { result, rerender } = renderHook(
      ({ reportDate }) => useDailyFundReport(reportDate),
      { wrapper: Wrapper, initialProps: { reportDate: date } },
    );
    await waitFor(() => expect(result.current.data).toEqual(first));
    rerender({ reportDate: second.date });
    await waitFor(() => expect(result.current.data).toEqual(second));
    rerender({ reportDate: date });
    await waitFor(() => expect(result.current.data).toEqual(first));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it.each(mutations)(
    "$name invalidates financial reads and leaves unrelated caches unchanged",
    async ({ method, url, payload, run, detail }) => {
      const data = {
        id,
        status: "PENDING",
        amount: "25.01",
        amount_delta: "-0.02",
      };
      const send = vi.spyOn(apiClient, method).mockResolvedValue({ data });
      const keys = [
        financeKeys.donationList({}),
        financeKeys.fundTransactionList({}),
        financeKeys.adjustmentList({}),
        financeKeys.summary({}),
        financeKeys.pendingAuthorisations({}),
        financeKeys.auditList({}),
      ];
      for (const key of keys) client.setQueryData(key, []);
      const unrelated = ["members", "list"];
      client.setQueryData(unrelated, ["keep"]);
      const { result } = renderHook(useMutations, { wrapper: Wrapper });
      await act(async () => {
        expect(await run(result.current)).toEqual(data);
      });
      expectBoundWrite(send, url, payload);
      for (const key of keys)
        expect(client.getQueryState(key)?.isInvalidated).toBe(true);
      expect(client.getQueryState(unrelated)?.isInvalidated).toBe(false);
      expect(client.getQueryData(unrelated)).toEqual(["keep"]);
      if (detail) expect(client.getQueryData(detail)).toEqual(data);
    },
  );

  it("refetches a mounted confirmed summary after successful authorisation", async () => {
    const initial = { confirmed: { donations: { MMK: "100.01" } } };
    const updated = { confirmed: { donations: { MMK: "99.99" } } };
    const get = vi
      .spyOn(apiClient, "get")
      .mockResolvedValueOnce({ data: initial })
      .mockResolvedValueOnce({ data: updated });
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: { id, decision: "AUTHORISE" } });
    const { result } = renderHook(
      () => ({
        summary: useFinancialSummary(),
        authorise: useAuthoriseFinancialAdjustment(),
      }),
      { wrapper: Wrapper },
    );
    await waitFor(() => expect(result.current.summary.data).toEqual(initial));
    await act(async () => {
      await result.current.authorise.mutateAsync({ id, payload: decision });
    });
    await waitFor(() => expect(result.current.summary.data).toEqual(updated));
    expect(get).toHaveBeenCalledTimes(2);
    expectBoundWrite(post, `/finance/adjustments/${id}/authorise/`, decision);
  });

  it("keeps cached records unchanged on a failed mutation", async () => {
    const error = { isAxiosError: true, response: { status: 409 } };
    const patch = vi.spyOn(apiClient, "patch").mockRejectedValue(error);
    const original = { id, status: "PENDING", amount: "100.01" };
    const key = financeKeys.donationDetail(id);
    client.setQueryData(key, original);
    const { result } = renderHook(() => useUpdateDonation(), {
      wrapper: Wrapper,
    });
    await act(async () => {
      await expect(
        result.current.mutateAsync({ id, payload: amountUpdate }),
      ).rejects.toBe(error);
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(patch).toHaveBeenCalledTimes(1);
    expect(client.getQueryData(key)).toEqual(original);
    expect(client.getQueryState(key)?.isInvalidated).toBe(false);
  });

  it("propagates a forbidden query without exposing a cached result for that query", async () => {
    const error = { isAxiosError: true, response: { status: 403 } };
    const get = vi.spyOn(apiClient, "get").mockRejectedValue(error);
    const { result } = renderHook(() => useDonations(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBe(error);
    expect(result.current.data).toBeUndefined();
    expect(get).toHaveBeenCalledTimes(1);
  });
});
