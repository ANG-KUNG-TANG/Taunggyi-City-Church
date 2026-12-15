import {
  act,
  cleanup,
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
import { FinancialAuthorizationPage } from "@/features/finance/pages/FinancialAuthorizationPage";
import FinanceDashboardPage from "@/features/finance/pages/FinanceDashboardPage";
import { financeLabels } from "@/features/finance/i18n/financeLabels";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";
import { ROLE_ACCESS } from "@/permissions/roleAccess";
import type {
  Donation,
  FundTransaction,
  FinancialAdjustment,
  PendingFinancialRecords,
} from "@/features/finance/types/finance.types";

const mocks = vi.hoisted(() => ({
  queue: vi.fn(),
  donation: vi.fn(),
  fund: vi.fn(),
  adjustment: vi.fn(),
  approveDonation: vi.fn(),
  approveFund: vi.fn(),
  approveAdjustment: vi.fn(),
  retry: vi.fn(),
  reset: vi.fn(),
  summary: vi.fn(),
}));
vi.mock("@/features/finance/hooks/useFinance", () => ({
  usePendingAuthorisationsReport: mocks.queue,
  useFinancialSummary: mocks.summary,
  useDonation: mocks.donation,
  useFundTransaction: mocks.fund,
  useFinancialAdjustment: mocks.adjustment,
  useAuthoriseDonation: () => ({
    mutateAsync: mocks.approveDonation,
    isPending: false,
    reset: mocks.reset,
  }),
  useAuthoriseFundTransaction: () => ({
    mutateAsync: mocks.approveFund,
    isPending: false,
    reset: mocks.reset,
  }),
  useAuthoriseFinancialAdjustment: () => ({
    mutateAsync: mocks.approveAdjustment,
    isPending: false,
    reset: mocks.reset,
  }),
}));
const en = financeLabels.en;
const my = financeLabels.my;
const stamp = "2026-12-01T00:00:00Z";
const common = {
  transaction_date: "2026-12-01",
  category_id: "category-1",
  amount: "123456.30",
  currency_code: "MMK",
  notes: null,
  status: "PENDING" as const,
  created_by: "staff",
  updated_by: "staff",
  created_at: stamp,
  updated_at: stamp,
  authorised_at: null,
  authorised_by: null,
};
const donation: Donation = {
  ...common,
  id: "donation-1",
  payment_method: "Cash",
  donor_identity: "Private donor",
  is_anonymous: false,
};
const fund: FundTransaction = {
  ...common,
  id: "fund-1",
  transaction_type: "EXPENSE",
  currency_code: "USD",
  amount: "32.10",
};
const original: FundTransaction = {
  ...fund,
  id: "original-1",
  status: "AUTHORISED",
  authorised_at: stamp,
  authorised_by: "staff",
};
const adjustment: FinancialAdjustment = {
  id: "adjustment-1",
  donation_id: null,
  fund_transaction_id: original.id,
  adjustment_type: "CORRECTION",
  amount_delta: "-2.10",
  reason: "စာရင်းပြင်ဆင်ချက်",
  status: "PENDING",
  created_by: "staff",
  updated_by: "staff",
  created_at: stamp,
  updated_at: stamp,
};
const pending: PendingFinancialRecords = {
  donations: [
    {
      id: donation.id,
      transaction_date: donation.transaction_date,
      category_id: donation.category_id,
      category_name: "Offering",
      amount: donation.amount,
      currency_code: donation.currency_code,
      payment_method: donation.payment_method,
      status: donation.status,
      created_at: stamp,
      authorised_at: null,
    },
  ],
  fund_transactions: [
    {
      id: fund.id,
      transaction_date: fund.transaction_date,
      category_id: fund.category_id,
      category_name: "General",
      amount: fund.amount,
      currency_code: fund.currency_code,
      transaction_type: fund.transaction_type,
      status: fund.status,
      created_at: stamp,
      authorised_at: null,
    },
  ],
  adjustments: [
    {
      id: adjustment.id,
      donation_id: null,
      fund_transaction_id: original.id,
      adjustment_type: adjustment.adjustment_type,
      amount_delta: adjustment.amount_delta,
      status: adjustment.status,
      created_at: stamp,
    },
  ],
};
const query = <T,>(data: T) => ({
  data,
  isLoading: false,
  isFetching: false,
  isError: false,
  error: null,
  refetch: mocks.retry,
});
async function mount(
  role: string | null = "PASTOR",
  path = "/finance/authorisations",
) {
  vi.spyOn(settingsService, "getPreferences").mockResolvedValue({
    preferred_language: "en",
  });
  vi.spyOn(settingsService, "updateLanguage").mockImplementation(
    async (language) => ({ preferred_language: language }),
  );
  await act(async () => {
    render(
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
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route
                element={<ProtectedRoute allowedRoles={ROLE_ACCESS.finance} />}
              >
                <Route path="/finance" element={<FinanceDashboardPage />} />
                <Route
                  path="/finance/authorisations"
                  element={<FinancialAuthorizationPage />}
                />
              </Route>
              <Route path="/forbidden" element={<p>Forbidden test route</p>} />
              <Route path="/login" element={<p>Login test route</p>} />
            </Routes>
          </MemoryRouter>
        </LanguageProvider>
      </AuthContext.Provider>,
    );
  });
}
async function review(id: string) {
  const row = screen.getByRole("cell", { name: id }).closest("tr")!;
  await userEvent.click(
    within(row).getByRole("button", { name: en.authReview }),
  );
}
async function choose(decision: "AUTHORISE" | "REJECT", reason?: string) {
  await userEvent.selectOptions(
    screen.getByLabelText(en.authDecision),
    decision,
  );
  if (reason)
    await userEvent.type(screen.getByLabelText(en.authReason), reason);
  await userEvent.click(screen.getByRole("checkbox", { name: en.authConfirm }));
}
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  mocks.queue.mockReturnValue(query({ pending }));
  mocks.summary.mockReturnValue(
    query({ confirmed: { donations: {}, fund_income: {}, fund_expenses: {} } }),
  );
  mocks.donation.mockImplementation((id: string) =>
    query(id === donation.id ? donation : undefined),
  );
  mocks.fund.mockImplementation((id: string) =>
    query(id === fund.id ? fund : id === original.id ? original : undefined),
  );
  mocks.adjustment.mockImplementation((id: string) =>
    query(id === adjustment.id ? adjustment : undefined),
  );
  mocks.approveDonation.mockResolvedValue({});
  mocks.approveFund.mockResolvedValue({});
  mocks.approveAdjustment.mockResolvedValue({});
  mocks.retry.mockResolvedValue({});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

describe("Financial authorisation", () => {
  it.each(["PASTOR", "ADMINISTRATOR"])(
    "allows %s to review the queue",
    async (role) => {
      await mount(role);
      expect(
        screen.getByRole("heading", { name: en.authManagement }),
      ).toBeInTheDocument();
      expect(
        screen.getAllByRole("button", { name: en.authReview }),
      ).toHaveLength(3);
      expect(screen.getByText("123,456.30 MMK")).toBeInTheDocument();
      expect(screen.getByText("32.10 USD")).toBeInTheDocument();
      expect(screen.queryByText("Private donor")).not.toBeInTheDocument();
    },
  );
  it.each(["ZONE_LEADER", null])(
    "denies %s without loading finance",
    async (role) => {
      await mount(role);
      expect(
        screen.getByText(role ? "Forbidden test route" : "Login test route"),
      ).toBeInTheDocument();
      expect(mocks.queue).not.toHaveBeenCalled();
    },
  );
  it("exposes the review queue with all columns and protected record details", async () => {
    await mount();
    const table = screen.getByRole("table", { name: en.pendingAuthorisations });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual([
      en.authRecordType,
      en.authRecordId,
      en.date,
      en.amount,
      en.action,
    ]);
    expect(
      within(table).getAllByRole("button", { name: en.authReview }),
    ).toHaveLength(3);
    expect(
      within(table).getByRole("cell", { name: "32.10 USD" }),
    ).toBeInTheDocument();
    expect(within(table).queryByText("Private donor")).not.toBeInTheDocument();
  });

  it("navigates from the finance dashboard", async () => {
    await mount("PASTOR", "/finance");
    await userEvent.click(
      screen.getByRole("button", { name: en.manageAuthorisations }),
    );
    expect(
      screen.getByRole("heading", { name: en.authManagement }),
    ).toBeInTheDocument();
  });
  it("authorises a donation only after review and confirmation", async () => {
    await mount();
    await review(donation.id);
    expect(screen.queryByText("Private donor")).not.toBeInTheDocument();
    await userEvent.selectOptions(
      screen.getByLabelText(en.authDecision),
      "AUTHORISE",
    );
    expect(screen.getByRole("button", { name: en.authSubmit })).toBeDisabled();
    await userEvent.click(
      screen.getByRole("checkbox", { name: en.authConfirm }),
    );
    await userEvent.click(screen.getByRole("button", { name: en.authSubmit }));
    await waitFor(() =>
      expect(mocks.approveDonation).toHaveBeenCalledWith({
        id: donation.id,
        payload: { decision: "AUTHORISE", reason: null },
      }),
    );
    expect(await screen.findByText(en.authSaved)).toBeInTheDocument();
    expect(
      screen.queryByRole("cell", { name: donation.id }),
    ).not.toBeInTheDocument();
    expect(mocks.approveFund).not.toHaveBeenCalled();
  });
  it("requires a non-blank rejection reason and preserves its Unicode value", async () => {
    await mount();
    await review(fund.id);
    await choose("REJECT", "   ");
    expect(screen.getByRole("button", { name: en.authSubmit })).toBeDisabled();
    await userEvent.type(screen.getByLabelText(en.authReason), "စာရင်းမှားနေသည်");
    expect(screen.getByRole("button", { name: en.authSubmit })).toBeDisabled();
    await userEvent.click(
      screen.getByRole("checkbox", { name: en.authConfirm }),
    );
    await userEvent.click(screen.getByRole("button", { name: en.authSubmit }));
    await waitFor(() =>
      expect(mocks.approveFund).toHaveBeenCalledWith({
        id: fund.id,
        payload: { decision: "REJECT", reason: "စာရင်းမှားနေသည်" },
      }),
    );
  });
  it("reviews an adjustment with the linked original currency and reason", async () => {
    await mount();
    await review(adjustment.id);
    expect(screen.getByText("-2.10 USD")).toBeInTheDocument();
    expect(screen.getByText(adjustment.reason)).toBeInTheDocument();
    expect(mocks.fund).toHaveBeenCalledWith(original.id);
    await choose("AUTHORISE");
    await userEvent.click(screen.getByRole("button", { name: en.authSubmit }));
    await waitFor(() =>
      expect(mocks.approveAdjustment).toHaveBeenCalledWith({
        id: adjustment.id,
        payload: { decision: "AUTHORISE", reason: null },
      }),
    );
  });
  it("blocks an adjustment when its original cannot be verified", async () => {
    mocks.fund.mockImplementation(() => query(undefined));
    await mount();
    await review(adjustment.id);
    expect(screen.getByRole("alert")).toHaveTextContent(en.authUnavailable);
    expect(
      screen.queryByRole("button", { name: en.authSubmit }),
    ).not.toBeInTheDocument();
  });
  it("blocks a stale record already decided elsewhere", async () => {
    mocks.donation.mockReturnValue(
      query({ ...donation, status: "AUTHORISED" }),
    );
    await mount();
    await review(donation.id);
    expect(screen.getByRole("alert")).toHaveTextContent(en.authUnavailable);
    expect(mocks.approveDonation).not.toHaveBeenCalled();
  });
  it("preserves the decision and reason across language switching", async () => {
    await mount();
    await review(fund.id);
    await choose("REJECT", "ပြင်ဆင်ရန်");
    const selector = screen.getByRole("combobox", {
      name: translations.en.common.language,
    });
    await waitFor(() => expect(selector).toBeEnabled());
    await userEvent.selectOptions(selector, "my");
    expect(
      await screen.findByRole("heading", { name: my.authManagement }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(my.authDecision)).toHaveValue("REJECT");
    expect(screen.getByLabelText(my.authReason)).toHaveValue("ပြင်ဆင်ရန်");
    await userEvent.click(screen.getByRole("button", { name: my.authSubmit }));
    await waitFor(() =>
      expect(mocks.approveFund).toHaveBeenCalledWith({
        id: fund.id,
        payload: { decision: "REJECT", reason: "ပြင်ဆင်ရန်" },
      }),
    );
  });
  it("requires fresh review after a conflict and never retries automatically", async () => {
    mocks.approveDonation.mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        status: 409,
        data: { detail: "This financial record has already been decided." },
      },
    });
    await mount();
    await review(donation.id);
    await choose("AUTHORISE");
    await userEvent.click(screen.getByRole("button", { name: en.authSubmit }));
    expect(await screen.findByRole("alert")).toHaveTextContent(en.conflict);
    expect(screen.getByRole("button", { name: en.authSubmit })).toBeDisabled();
    expect(mocks.approveDonation).toHaveBeenCalledTimes(1);
    await userEvent.click(
      screen.getAllByRole("button", { name: en.authRefresh })[0],
    );
    expect(
      screen.getByRole("checkbox", { name: en.authConfirm }),
    ).not.toBeChecked();
    expect(mocks.retry).toHaveBeenCalled();
  });
  it("shows an empty pending queue", async () => {
    mocks.queue.mockReturnValue(
      query({
        pending: { donations: [], fund_transactions: [], adjustments: [] },
      }),
    );
    await mount();
    expect(screen.getByText(en.authEmpty)).toBeInTheDocument();
  });
  it("shows queue errors and supports retry", async () => {
    mocks.queue.mockReturnValue({
      ...query(undefined),
      isError: true,
      error: new Error("network"),
    });
    await mount();
    expect(screen.getByRole("alert")).toHaveTextContent(en.loadPendingError);
    await userEvent.click(screen.getByRole("button", { name: en.authRefresh }));
    expect(mocks.retry).toHaveBeenCalled();
  });
});
