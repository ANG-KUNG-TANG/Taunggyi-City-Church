import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { settingsService } from "@/features/settings/services/settingsService";
import {
  FinancialReportsPage,
  validReportPeriod,
} from "@/features/finance/pages/FinancialReportsPage";
import {
  financeLabels,
  formatFinanceAmount,
} from "@/features/finance/i18n/financeLabels";
import { financeService } from "@/features/finance/services/financeService";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import {
  LANGUAGE_LOCALES,
  LANGUAGE_STORAGE_KEY,
  translations,
} from "@/i18n/config";
import type {
  DailyDonationReportGroup,
  DailyFundReportGroup,
  MonthlyDonationReportGroup,
} from "@/features/finance/types/finance.types";

const en = financeLabels.en;
const my = financeLabels.my;
const totals = {
  category_id: "c1",
  category_name: "General",
  currency_code: "MMK",
  authorised_total: "9999999999999999.30",
  pending_total: "200.00",
  rejected_total: "50.00",
  confirmed_total: "9999999999999997.20",
};
const donation: DailyDonationReportGroup = {
  ...totals,
  payment_method: "Cash",
  donations: [
    {
      id: "donation-1",
      transaction_date: "2026-12-01",
      category_id: "c1",
      category_name: "General",
      currency_code: "MMK",
      payment_method: "Cash",
      amount: "32.10",
      status: "AUTHORISED",
      created_at: "2026-12-01T00:00:00Z",
      authorised_at: "2026-12-01T01:00:00Z",
    },
  ],
};
const fund: DailyFundReportGroup = {
  ...totals,
  transaction_type: "EXPENSE",
  authorised_adjustment_total: "-2.10",
};
const monthly: MonthlyDonationReportGroup = {
  ...totals,
  authorised_adjustment_total: "-2.10",
};
let client: QueryClient;
async function mount(role: string | null = "PASTOR") {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <AuthContext.Provider
          value={{
            user: role
              ? { id: "reviewer", email: "reviewer@example.com", roles: [role] }
              : null,
            isAuthenticated: Boolean(role),
            isLoading: false,
            login: vi.fn(),
            logout: vi.fn(),
          }}
        >
          <LanguageProvider
            accountId={role ? "reviewer" : null}
            sessionVersion={getAuthSessionVersion()}
          >
            <LanguageSelector />
            <MemoryRouter>
              <FinancialReportsPage />
            </MemoryRouter>
          </LanguageProvider>
        </AuthContext.Provider>
      </QueryClientProvider>,
    );
  });
}
async function generate(kind: string, value: string) {
  await screen.findByText("General · MMK · Cash");
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: en.frType }),
    kind,
  );
  fireEvent.change(
    screen.getByLabelText(kind.startsWith("daily") ? en.frDate : en.frMonth),
    { target: { value } },
  );
  await userEvent.click(screen.getByRole("button", { name: en.frGenerate }));
}
beforeEach(() => {
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  vi.spyOn(settingsService, "getPreferences").mockResolvedValue({
    preferred_language: "en",
  });
  vi.spyOn(settingsService, "updateLanguage").mockImplementation(
    async (language) => ({ preferred_language: language }),
  );
  vi.spyOn(financeService, "getDailyDonationReport").mockImplementation(
    async (date) => ({
      date,
      results: [
        donation,
        {
          ...donation,
          currency_code: "USD",
          authorised_total: "10.00",
          confirmed_total: "10.00",
          donations: [],
        },
      ],
    }),
  );
  vi.spyOn(financeService, "getDailyFundReport").mockImplementation(
    async (date) => ({ date, results: [fund] }),
  );
  vi.spyOn(financeService, "getMonthlyDonationReport").mockImplementation(
    async (year, month) => ({ year, month, results: [monthly] }),
  );
  vi.spyOn(financeService, "getMonthlyIncomeReport").mockImplementation(
    async (year, month) => ({
      year,
      month,
      results: [
        {
          currency_code: "MMK",
          donation_income: "100.00",
          fund_income: "50.00",
          total_income: "150.00",
        },
        {
          currency_code: "USD",
          donation_income: "3.00",
          fund_income: "4.00",
          total_income: "7.00",
        },
      ],
    }),
  );
});
afterEach(() => {
  cleanup();
  client?.clear();
  vi.restoreAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

describe("Financial reports", () => {
  it.each(["PASTOR", "ADMINISTRATOR"])(
    "allows %s and preserves exact totals and currency separation",
    async (role) => {
      await mount(role);
      expect(
        await screen.findByText("9,999,999,999,999,997.20 MMK"),
      ).toBeInTheDocument();
      expect(screen.getAllByText("10.00 USD")).toHaveLength(2);
      const group = screen
        .getByText("General · MMK · Cash")
        .closest("section")!;
      expect(within(group).getByText("200.00 MMK")).toBeInTheDocument();
      expect(within(group).getByText("50.00 MMK")).toBeInTheDocument();
      expect(screen.queryByText(en.frAdjustments)).not.toBeInTheDocument();
      expect(financeService.getDailyFundReport).not.toHaveBeenCalled();
    },
  );
  it.each(["ZONE_LEADER", null])(
    "denies %s before financial requests",
    async (role) => {
      await mount(role);
      expect(screen.getByRole("alert")).toHaveTextContent(en.accessDenied);
      expect(financeService.getDailyDonationReport).not.toHaveBeenCalled();
    },
  );
  it("applies daily fund date and shows signed adjustment and separate totals", async () => {
    await mount();
    await generate("dailyFunds", "2026-12-02");
    expect(await screen.findByText("-2.10 MMK")).toBeInTheDocument();
    expect(financeService.getDailyFundReport).toHaveBeenCalledWith(
      "2026-12-02",
    );
    expect(
      screen.getByText(`General · MMK · ${en.fundTypeExpense}`),
    ).toBeInTheDocument();
  });
  it("generates monthly donations using numeric year and month", async () => {
    await mount();
    await generate("monthlyDonations", "2026-11");
    expect(await screen.findByText("-2.10 MMK")).toBeInTheDocument();
    expect(financeService.getMonthlyDonationReport).toHaveBeenCalledWith(
      2026,
      11,
    );
  });
  it("displays monthly income only, separately by currency", async () => {
    await mount();
    await generate("monthlyIncome", "2026-11");
    expect(await screen.findByText("150.00 MMK")).toBeInTheDocument();
    expect(screen.getByText("7.00 USD")).toBeInTheDocument();
    expect(screen.getByText(en.frIncomeNote)).toBeInTheDocument();
    expect(financeService.getMonthlyIncomeReport).toHaveBeenCalledWith(
      2026,
      11,
    );
  });
  it("does not fetch draft changes until generated and preserves them across translation", async () => {
    await mount();
    await screen.findByText("General · MMK · Cash");
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: en.frType }),
      "monthlyIncome",
    );
    fireEvent.change(screen.getByLabelText(en.frMonth), {
      target: { value: "2026-10" },
    });
    expect(screen.getByText(en.frDraft)).toBeInTheDocument();
    expect(financeService.getMonthlyIncomeReport).not.toHaveBeenCalled();
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: translations.en.common.language }),
      "my",
    );
    expect(
      await screen.findByRole("heading", { name: my.frTitle }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(my.frMonth)).toHaveValue("2026-10");
    expect(
      screen.getByText(
        `${formatFinanceAmount(totals.confirmed_total, LANGUAGE_LOCALES.my)} MMK`,
      ),
    ).toBeInTheDocument();
  });
  it("shows empty results", async () => {
    vi.mocked(financeService.getDailyDonationReport).mockImplementation(
      async (date) => ({ date, results: [] }),
    );
    await mount();
    expect(await screen.findByText(en.frEmpty)).toBeInTheDocument();
  });
  it("hides data on forbidden response and can retry", async () => {
    vi.mocked(financeService.getDailyDonationReport).mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 403 },
    });
    await mount();
    expect(await screen.findByRole("alert")).toHaveTextContent(en.accessDenied);
    expect(screen.queryByText("General · MMK · Cash")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: en.retry }));
    expect(await screen.findByText("General · MMK · Cash")).toBeInTheDocument();
  });
  it.each(["2026-02-30", "0000-01-01", ""])(
    "rejects invalid daily date %s",
    (date) =>
      expect(
        validReportPeriod({ kind: "dailyFunds", date, month: "2026-01" }),
      ).toBe(false),
  );
  it.each(["2026-13", "0000-01", ""])("rejects invalid month %s", (month) =>
    expect(
      validReportPeriod({ kind: "monthlyIncome", date: "2026-01-01", month }),
    ).toBe(false),
  );
});
