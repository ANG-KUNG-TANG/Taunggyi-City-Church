import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { financeService } from "@/features/finance/services/financeService";

const id = "11111111-1111-4111-8111-111111111111";
const category_id = "22222222-2222-4222-8222-222222222222";
const date = "2026-12-09";
const range = { start_date: "2026-12-01", end_date: date };
const donation = {
  transaction_date: date,
  amount: "999999999999.99",
  currency_code: "MMK",
  category_id,
  payment_method: "Cash",
  is_anonymous: true,
} as const;
const fund = {
  transaction_date: date,
  amount: "10.01",
  currency_code: "USD",
  category_id,
  transaction_type: "EXPENSE",
} as const;
const adjustment = {
  donation_id: id,
  adjustment_type: "CORRECTION",
  amount_delta: "-0.01",
  reason: "Verified correction",
} as const;
const decision = { decision: "REJECT", reason: "Review required" } as const;
const update = { amount: "12.34" };
const adjustmentUpdate = { amount_delta: "-0.02", reason: "Updated reason" };
const donationFilters = {
  ...range,
  status: "AUTHORISED",
  category_id,
} as const;
const fundFilters = { ...range, transaction_type: "EXPENSE" } as const;
const adjustmentFilters = { donation_id: id, status: "PENDING" } as const;
const auditFilters = {
  entity_type: "Donation",
  entity_id: id,
  page: 2,
  page_size: 20,
};

// Deliberately use literal URL expectations, not the same endpoint constants as
// the implementation: a changed endpoint must fail a contract test.
const reads = [
  {
    name: "donation list",
    run: () => financeService.getDonations(donationFilters),
    args: ["/finance/donations/", { params: donationFilters }],
  },
  {
    name: "donation detail",
    run: () => financeService.getDonation(id),
    args: [`/finance/donations/${id}/`],
  },
  {
    name: "fund list",
    run: () => financeService.getFundTransactions(fundFilters),
    args: ["/finance/fund-transactions/", { params: fundFilters }],
  },
  {
    name: "fund detail",
    run: () => financeService.getFundTransaction(id),
    args: [`/finance/fund-transactions/${id}/`],
  },
  {
    name: "adjustment list",
    run: () => financeService.getAdjustments(adjustmentFilters),
    args: ["/finance/adjustments/", { params: adjustmentFilters }],
  },
  {
    name: "adjustment detail",
    run: () => financeService.getAdjustment(id),
    args: [`/finance/adjustments/${id}/`],
  },
  {
    name: "audit history",
    run: () => financeService.getAuditHistory(auditFilters),
    args: ["/finance/audit-history/", { params: auditFilters }],
  },
  {
    name: "summary",
    run: () => financeService.getFinancialSummary(range),
    args: ["/finance/reports/summary/", { params: range }],
  },
  {
    name: "daily funds",
    run: () => financeService.getDailyFundReport(date),
    args: ["/finance/reports/daily-funds/", { params: { date } }],
  },
  {
    name: "daily donations",
    run: () => financeService.getDailyDonationReport(date),
    args: ["/finance/reports/daily-donations/", { params: { date } }],
  },
  {
    name: "monthly donations",
    run: () => financeService.getMonthlyDonationReport(2026, 12),
    args: [
      "/finance/reports/monthly-donations/",
      { params: { year: 2026, month: 12 } },
    ],
  },
  {
    name: "monthly income",
    run: () => financeService.getMonthlyIncomeReport(2026, 12),
    args: [
      "/finance/reports/monthly-income/",
      { params: { year: 2026, month: 12 } },
    ],
  },
  {
    name: "pending report",
    run: () => financeService.getPendingAuthorisationsReport(range),
    args: ["/finance/reports/pending-authorisations/", { params: range }],
  },
  {
    name: "scoped categories",
    run: () => financeService.getFinancialCategories("FUND"),
    args: ["/finance/categories/", { params: { scope: "FUND" } }],
  },
  {
    name: "all categories",
    run: () => financeService.getFinancialCategories(),
    args: ["/finance/categories/", { params: undefined }],
  },
];
const writes = [
  {
    name: "create donation",
    method: "post",
    run: () => financeService.createDonation(donation),
    args: ["/finance/donations/", donation],
  },
  {
    name: "update donation",
    method: "patch",
    run: () => financeService.updateDonation(id, update),
    args: [`/finance/donations/${id}/`, update],
  },
  {
    name: "decide donation",
    method: "post",
    run: () => financeService.authoriseDonation(id, decision),
    args: [`/finance/donations/${id}/authorise/`, decision],
  },
  {
    name: "create fund",
    method: "post",
    run: () => financeService.createFundTransaction(fund),
    args: ["/finance/fund-transactions/", fund],
  },
  {
    name: "update fund",
    method: "patch",
    run: () => financeService.updateFundTransaction(id, update),
    args: [`/finance/fund-transactions/${id}/`, update],
  },
  {
    name: "decide fund",
    method: "post",
    run: () => financeService.authoriseFundTransaction(id, decision),
    args: [`/finance/fund-transactions/${id}/authorise/`, decision],
  },
  {
    name: "create adjustment",
    method: "post",
    run: () => financeService.createAdjustment(adjustment),
    args: ["/finance/adjustments/", adjustment],
  },
  {
    name: "update adjustment",
    method: "patch",
    run: () => financeService.updateAdjustment(id, adjustmentUpdate),
    args: [`/finance/adjustments/${id}/`, adjustmentUpdate],
  },
  {
    name: "decide adjustment",
    method: "post",
    run: () => financeService.authoriseAdjustment(id, decision),
    args: [`/finance/adjustments/${id}/authorise/`, decision],
  },
] as const;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Finance HTTP contracts", () => {
  it.each(reads)(
    "reads $name with the exact endpoint and parameters",
    async ({ run, args }) => {
      // The service is a transport wrapper; assert the unmodified response body.
      const data = { amount: "9999999999999999.30", currency_code: "MMK" };
      const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data });
      expect(await run()).toBe(data);
      expect(get).toHaveBeenCalledExactlyOnceWith(args[0], {
        ...(args[1] as object | undefined),
        expectedAuthSessionVersion: getAuthSessionVersion(),
      });
    },
  );

  it.each(writes)(
    "writes $name without transforming the payload",
    async ({ run, method, args }) => {
      const data = { id, amount_delta: "-0.01" };
      const send = vi.spyOn(apiClient, method).mockResolvedValue({ data });
      expect(await run()).toBe(data);
      expect(send).toHaveBeenCalledExactlyOnceWith(...args, {
        expectedAuthSessionVersion: getAuthSessionVersion(),
      });
    },
  );

  it("uses empty filters for unfiltered lists and reports", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data: [] });
    await financeService.getDonations();
    await financeService.getFundTransactions();
    await financeService.getAdjustments();
    await financeService.getAuditHistory();
    await financeService.getFinancialSummary();
    await financeService.getPendingAuthorisationsReport();
    expect(get.mock.calls.map((call) => call[1])).toEqual(
      Array.from({ length: 6 }, () => ({
        params: {},
        expectedAuthSessionVersion: getAuthSessionVersion(),
      })),
    );
  });

  it.each([401, 403, 409, 500])(
    "propagates HTTP %i without inventing data or retrying writes",
    async (status) => {
      const error = { isAxiosError: true, response: { status } };
      const get = vi.spyOn(apiClient, "get").mockRejectedValue(error);
      const post = vi.spyOn(apiClient, "post").mockRejectedValue(error);
      await expect(financeService.getFinancialSummary()).rejects.toBe(error);
      await expect(financeService.authoriseDonation(id, decision)).rejects.toBe(
        error,
      );
      expect(get).toHaveBeenCalledTimes(1);
      expect(post).toHaveBeenCalledTimes(1);
    },
  );
});
