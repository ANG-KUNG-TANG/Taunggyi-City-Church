import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { ProtectedRoute } from "@/app/ProtectedRoute";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { settingsService } from "@/features/settings/services/settingsService";
import { FundTransactionManagementPage } from "@/features/finance/pages/FundTransactionManagementPage";
import FinanceDashboardPage from "@/features/finance/pages/FinanceDashboardPage";
import { financeLabels } from "@/features/finance/i18n/financeLabels";
import type {
  FinancialCategory,
  FundTransaction,
} from "@/features/finance/types/finance.types";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";
import { ROLE_ACCESS } from "@/permissions/roleAccess";

const mocks = vi.hoisted(() => ({
  records: vi.fn(),
  categories: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  reset: vi.fn(),
  retry: vi.fn(),
  summary: vi.fn(),
  pending: vi.fn(),
}));
vi.mock("@/features/finance/hooks/useFinance", () => ({
  useFundTransactions: mocks.records,
  useFinancialCategories: mocks.categories,
  useFinancialSummary: mocks.summary,
  usePendingAuthorisationsReport: mocks.pending,
  useCreateFundTransaction: () => ({
    mutateAsync: mocks.create,
    reset: mocks.reset,
    isPending: false,
    error: null,
  }),
  useUpdateFundTransaction: () => ({
    mutateAsync: mocks.update,
    reset: mocks.reset,
    isPending: false,
    error: null,
  }),
}));
const en = financeLabels.en;
const my = financeLabels.my;
const category: FinancialCategory = {
  id: "category-1",
  code: "GENERAL",
  name: "ရန်ပုံငွေ",
  scope: "FUND",
  description: null,
};
const record: FundTransaction = {
  id: "fund-1",
  transaction_date: "2026-12-01",
  transaction_type: "INCOME",
  category_id: category.id,
  amount: "123456.30",
  currency_code: "MMK",
  notes: "မှတ်ချက်",
  status: "PENDING",
  created_by: "staff-1",
  updated_by: "staff-1",
  created_at: "2026-12-01T01:00:00Z",
  updated_at: "2026-12-01T01:00:00Z",
  authorised_by: null,
  authorised_at: null,
};
const query = <T,>(data: T) => ({
  data,
  isLoading: false,
  isSuccess: true,
  isError: false,
  error: null,
  refetch: mocks.retry,
});

function mount(
  role: string | null = "PASTOR",
  path = "/finance/fund-transactions",
) {
  vi.spyOn(settingsService, "getPreferences").mockResolvedValue({
    preferred_language: "en",
  });
  vi.spyOn(settingsService, "updateLanguage").mockImplementation(
    async (language) => ({ preferred_language: language }),
  );
  return render(
    <AuthContext.Provider
      value={{
        user: role
          ? {
              id: "finance-reviewer",
              email: "reviewer@example.com",
              roles: [role],
            }
          : null,
        isAuthenticated: Boolean(role),
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <LanguageProvider
        accountId={role ? "finance-reviewer" : null}
        sessionVersion={getAuthSessionVersion()}
      >
        <LanguageSelector />
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.finance} />}
            >
              <Route path="/finance" element={<FinanceDashboardPage />} />
              <Route
                path="/finance/fund-transactions"
                element={<FundTransactionManagementPage />}
              />
            </Route>
            <Route path="/forbidden" element={<p>Forbidden test route</p>} />
            <Route path="/login" element={<p>Login test route</p>} />
          </Routes>
        </MemoryRouter>
      </LanguageProvider>
    </AuthContext.Provider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  mocks.records.mockReturnValue(
    query([
      record,
      {
        ...record,
        id: "fund-2",
        status: "AUTHORISED",
        currency_code: "USD",
        transaction_type: "EXPENSE",
      },
      { ...record, id: "fund-3", status: "REJECTED" },
    ]),
  );
  mocks.categories.mockReturnValue(query([category]));
  mocks.create.mockResolvedValue(record);
  mocks.update.mockResolvedValue(record);
  mocks.summary.mockReturnValue(
    query({ confirmed: { donations: {}, fund_income: {}, fund_expenses: {} } }),
  );
  mocks.pending.mockReturnValue(
    query({
      pending: { donations: [], fund_transactions: [], adjustments: [] },
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

describe("Daily fund management", () => {
  it.each(["PASTOR", "ADMINISTRATOR"])(
    "allows %s and locks decided records",
    (role) => {
      mount(role);
      expect(
        screen.getByRole("heading", { name: en.fundManagement }),
      ).toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: en.edit })).toHaveLength(1);
      expect(screen.getAllByText(en.locked)).toHaveLength(2);
      expect(screen.getByText("123,456.30 USD")).toBeInTheDocument();
      expect(mocks.categories).toHaveBeenCalledWith("FUND");
    },
  );
  it("exposes the compact fund table with every column and exact amounts", async () => {
    mount();
    const table = await screen.findByRole("table", { name: en.fundRecords });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual([
      en.date,
      en.fundTransactionType,
      en.category,
      en.amount,
      en.status,
      en.action,
    ]);
    expect(
      within(table).getByRole("cell", { name: "123,456.30 USD" }),
    ).toBeInTheDocument();
    expect(
      within(table).getAllByRole("button", { name: en.edit }),
    ).toHaveLength(1);
  });

  it("blocks Zone Leaders before loading financial data", async () => {
    mount("ZONE_LEADER");
    expect(await screen.findByText("Forbidden test route")).toBeInTheDocument();
    expect(mocks.records).not.toHaveBeenCalled();
  });
  it("redirects anonymous visitors before loading financial data", async () => {
    mount(null);
    expect(await screen.findByText("Login test route")).toBeInTheDocument();
    expect(mocks.records).not.toHaveBeenCalled();
  });
  it("navigates from the finance dashboard", async () => {
    mount("PASTOR", "/finance");
    await userEvent.click(screen.getByRole("button", { name: en.manageFunds }));
    expect(
      screen.getByRole("heading", { name: en.fundManagement }),
    ).toBeInTheDocument();
  });
  it("filters by stable codes, prevents inverted dates and clears filters", async () => {
    mount();
    await userEvent.selectOptions(
      screen.getByLabelText(en.fundTransactionType),
      "EXPENSE",
    );
    await userEvent.selectOptions(screen.getByLabelText(en.status), "PENDING");
    await userEvent.selectOptions(
      screen.getByLabelText(en.category),
      category.id,
    );
    fireEvent.change(screen.getByLabelText(en.fromDate), {
      target: { value: "2026-12-01" },
    });
    fireEvent.change(screen.getByLabelText(en.toDate), {
      target: { value: "2026-12-03" },
    });
    expect(mocks.records).toHaveBeenLastCalledWith({
      transaction_type: "EXPENSE",
      status: "PENDING",
      category_id: category.id,
      start_date: "2026-12-01",
      end_date: "2026-12-03",
    });
    fireEvent.change(screen.getByLabelText(en.fromDate), {
      target: { value: "2026-12-04" },
    });
    expect(screen.getByLabelText(en.toDate)).toHaveValue("");
    await userEvent.click(
      screen.getByRole("button", { name: en.clearFilters }),
    );
    expect(mocks.records).toHaveBeenLastCalledWith({});
  });
  it.each(["INCOME", "EXPENSE"])(
    "creates %s with exact decimal-string payload",
    async (type) => {
      mount();
      await userEvent.click(
        screen.getByRole("button", { name: en.recordFund }),
      );
      fireEvent.change(
        screen.getByLabelText(en.transactionDate, { exact: false }),
        {
          target: { value: record.transaction_date },
        },
      );
      await userEvent.selectOptions(
        screen.getByLabelText(en.fundCategory),
        category.id,
      );
      await userEvent.selectOptions(
        screen.getAllByLabelText(en.fundTransactionType)[0],
        type,
      );
      fireEvent.change(screen.getByLabelText(en.amount, { exact: false }), {
        target: { value: "999999999999.99" },
      });
      fireEvent.change(screen.getByLabelText(en.notes), {
        target: { value: "မှတ်ချက်" },
      });
      await userEvent.click(screen.getByRole("button", { name: en.saveFund }));
      await waitFor(() =>
        expect(mocks.create).toHaveBeenCalledWith({
          transaction_date: record.transaction_date,
          transaction_type: type,
          category_id: category.id,
          amount: "999999999999.99",
          currency_code: "MMK",
          notes: "မှတ်ချက်",
        }),
      );
      expect(await screen.findByText(en.fundSaved)).toBeInTheDocument();
    },
  );
  it.each(["0", "-1.00", "1.001", "1000000000000", "1e2"])(
    "rejects invalid amount %s",
    async (amount) => {
      mount();
      await userEvent.click(
        screen.getByRole("button", { name: en.recordFund }),
      );
      await userEvent.selectOptions(
        screen.getByLabelText(en.fundCategory),
        category.id,
      );
      fireEvent.change(screen.getByLabelText(en.amount, { exact: false }), {
        target: { value: amount },
      });
      expect(screen.getByRole("button", { name: en.saveFund })).toBeDisabled();
      expect(screen.getByText(en.fundAmountInvalid)).toBeInTheDocument();
      expect(mocks.create).not.toHaveBeenCalled();
    },
  );
  it("preserves the pending edit draft and payload when switching to Burmese", async () => {
    mount("ADMINISTRATOR");
    await userEvent.click(screen.getByRole("button", { name: en.edit }));
    fireEvent.change(screen.getByLabelText(en.amount, { exact: false }), {
      target: { value: "100.20" },
    });
    const selector = screen.getByRole("combobox", {
      name: translations.en.common.language,
    });
    await waitFor(() => expect(selector).toBeEnabled());
    await userEvent.selectOptions(selector, "my");
    expect(
      await screen.findByRole("heading", { name: my.fundManagement }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(my.amount, { exact: false })).toHaveValue(
      "100.20",
    );
    expect(screen.getByLabelText(my.notes)).toHaveValue(record.notes);
    await userEvent.click(screen.getByRole("button", { name: my.saveChanges }));
    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith({
        id: record.id,
        payload: {
          transaction_date: record.transaction_date,
          transaction_type: record.transaction_type,
          category_id: category.id,
          amount: "100.20",
          currency_code: record.currency_code,
          notes: record.notes,
        },
      }),
    );
  });
  it("shows an empty state", () => {
    mocks.records.mockReturnValue(query([]));
    mount();
    expect(screen.getByText(en.fundEmpty)).toBeInTheDocument();
  });
  it("allows retry on a list failure", async () => {
    mocks.records.mockReturnValue({
      ...query([]),
      isError: true,
      error: new Error("failure"),
    });
    mount();
    expect(screen.getByRole("alert")).toHaveTextContent(en.fundLoadError);
    await userEvent.click(screen.getByRole("button", { name: en.tryAgain }));
    expect(mocks.retry).toHaveBeenCalled();
  });
  it("retains the draft after a failed mutation", async () => {
    mocks.create.mockRejectedValueOnce(new Error("failure"));
    mount();
    await userEvent.click(screen.getByRole("button", { name: en.recordFund }));
    await userEvent.selectOptions(
      screen.getByLabelText(en.fundCategory),
      category.id,
    );
    fireEvent.change(screen.getByLabelText(en.amount, { exact: false }), {
      target: { value: "10.20" },
    });
    await userEvent.click(screen.getByRole("button", { name: en.saveFund }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText(en.amount, { exact: false })).toHaveValue(
      "10.20",
    );
  });
});
