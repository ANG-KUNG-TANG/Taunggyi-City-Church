import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { ProtectedRoute } from "@/app/ProtectedRoute";
import { ROLE_ACCESS } from "@/permissions/roleAccess";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { settingsService } from "@/features/settings/services/settingsService";
import FinanceDashboardPage, {
  getChurchWeek,
} from "@/features/finance/pages/FinanceDashboardPage";
import { DonationManagementPage } from "@/features/finance/pages/DonationManagementPage";
import { auditLabels } from "@/features/audit/i18n/auditLabels";
import {
  financeLabels,
  financeErrorMessage,
  financeStatusLabel,
  formatFinanceAmount,
  formatFinanceDate,
  formatFinanceMessage,
} from "@/features/finance/i18n/financeLabels";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";
import type {
  Donation,
  FinancialCategory,
} from "@/features/finance/types/finance.types";

const mocks = vi.hoisted(() => ({
  summary: vi.fn(),
  pending: vi.fn(),
  donations: vi.fn(),
  categories: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  resetCreate: vi.fn(),
  resetUpdate: vi.fn(),
}));
vi.mock("@/features/finance/hooks/useFinance", () => ({
  useFinancialSummary: mocks.summary,
  usePendingAuthorisationsReport: mocks.pending,
  useDonations: mocks.donations,
  useFinancialCategories: mocks.categories,
  useCreateDonation: () => ({
    mutateAsync: mocks.create,
    reset: mocks.resetCreate,
    isPending: false,
    error: null,
  }),
  useUpdateDonation: () => ({
    mutateAsync: mocks.update,
    reset: mocks.resetUpdate,
    isPending: false,
    error: null,
  }),
}));
const en = financeLabels.en;
const my = financeLabels.my;
const category: FinancialCategory = {
  id: "category-1",
  code: "OFFERING",
  name: "ကျေးဇူးတော် အလှူ",
  scope: "DONATION",
  description: null,
};
const stamp = "2026-12-01T01:00:00Z";
const pending: Donation = {
  id: "donation-1",
  transaction_date: "2026-12-01",
  amount: "123456.30",
  currency_code: "MMK",
  category_id: category.id,
  payment_method: "ငွေသား",
  donor_identity: "Private donor",
  notes: "Private note",
  is_anonymous: false,
  status: "PENDING",
  created_by: "staff-1",
  updated_by: "staff-1",
  created_at: stamp,
  updated_at: stamp,
  authorised_by: null,
  authorised_at: null,
};
const authorised: Donation = {
  ...pending,
  id: "donation-2",
  amount: "20.00",
  currency_code: "USD",
  status: "AUTHORISED",
  is_anonymous: true,
  donor_identity: null,
  authorised_by: "staff-1",
  authorised_at: stamp,
};
const rejected: Donation = {
  ...pending,
  id: "donation-3",
  amount: "25.10",
  status: "REJECTED",
};
const summary = {
  start_date: "2026-12-01",
  end_date: "2026-12-07",
  confirmed: {
    donations: { MMK: "900719925474099312345.20", USD: "12.00" },
    fund_income: {},
    fund_expenses: { MMK: "-1.20" },
  },
};
const query = <T,>(data: T) => ({
  data,
  isLoading: false,
  isSuccess: true,
  isError: false,
  error: null,
  refetch: vi.fn(),
});
const backendError = (message: string, status = 400) => ({
  isAxiosError: true,
  response: { status, data: { detail: message } },
});
function mount(role = "PASTOR", path = "/finance") {
  vi.spyOn(settingsService, "getPreferences").mockResolvedValue({
    preferred_language: "en",
  });
  vi.spyOn(settingsService, "updateLanguage").mockImplementation(
    async (language) => ({ preferred_language: language }),
  );
  return render(
    <AuthContext.Provider
      value={{
        user: {
          id: "finance-reviewer",
          email: "reviewer@example.com",
          roles: [role],
        },
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <LanguageProvider
        accountId="finance-reviewer"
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
                path="/finance/donations"
                element={<DonationManagementPage />}
              />
              <Route
                path="/finance/audit-history"
                element={<p>Audit test destination</p>}
              />
            </Route>
            <Route path="/forbidden" element={<p>Forbidden test route</p>} />
          </Routes>
        </MemoryRouter>
      </LanguageProvider>
    </AuthContext.Provider>,
  );
}
async function switchLanguage(
  user: ReturnType<typeof userEvent.setup>,
  language: "en" | "my",
) {
  const selector = screen.getByRole("combobox", {
    name: translations[language === "my" ? "en" : "my"].common.language,
  });
  await waitFor(() => expect(selector).toBeEnabled());
  await user.selectOptions(selector, language);
  expect(
    await screen.findByRole("combobox", {
      name: translations[language].common.language,
    }),
  ).toHaveValue(language);
  expect(settingsService.updateLanguage).toHaveBeenCalledWith(
    language,
    getAuthSessionVersion(),
    expect.any(AbortSignal),
  );
}
function openDonations(role = "PASTOR") {
  return mount(role, "/finance/donations");
}
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  mocks.summary.mockReturnValue(query(summary));
  mocks.pending.mockReturnValue(
    query({
      pending: { donations: [pending], fund_transactions: [], adjustments: [] },
    }),
  );
  mocks.donations.mockReturnValue(query([pending, authorised, rejected]));
  mocks.categories.mockReturnValue(query([category]));
  mocks.create.mockResolvedValue(pending);
  mocks.update.mockResolvedValue(pending);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

describe("Bilingual finance and donations", () => {
  it("uses a Monday to Sunday Taunggyi week across the UTC date boundary", () => {
    expect(getChurchWeek(new Date("2026-12-06T18:00:00Z"))).toEqual({
      start_date: "2026-12-07",
      end_date: "2026-12-13",
    });
    expect(getChurchWeek(new Date("2026-01-01T00:00:00Z"))).toEqual({
      start_date: "2025-12-29",
      end_date: "2026-01-04",
    });
  });
  it("defaults to this week and can select last week or all dates", async () => {
    const user = userEvent.setup();
    mount();
    await waitFor(() =>
      expect(
        screen.getByRole("combobox", { name: translations.en.common.language }),
      ).toBeEnabled(),
    );
    expect(mocks.summary).toHaveBeenLastCalledWith(getChurchWeek());
    await user.click(
      screen.getByRole("button", { name: en.weeklyFinancePrevious }),
    );
    expect(mocks.summary).toHaveBeenLastCalledWith(
      getChurchWeek(new Date(), -1),
    );
    await user.click(screen.getByRole("button", { name: en.allDates }));
    expect(mocks.summary).toHaveBeenLastCalledWith({});
    expect(mocks.pending).toHaveBeenLastCalledWith();
  });
  it("keeps draft dates separate until applied and rejects inverted dates", async () => {
    const user = userEvent.setup();
    mount();
    await waitFor(() =>
      expect(
        screen.getByRole("combobox", { name: translations.en.common.language }),
      ).toBeEnabled(),
    );
    fireEvent.change(screen.getByLabelText(en.fromDate), {
      target: { value: "2026-11-30" },
    });
    fireEvent.change(screen.getByLabelText(en.toDate), {
      target: { value: "2026-11-29" },
    });
    expect(
      screen.getByRole("button", { name: en.weeklyFinanceApply }),
    ).toBeDisabled();
    expect(mocks.summary).toHaveBeenLastCalledWith(getChurchWeek());
    fireEvent.change(screen.getByLabelText(en.toDate), {
      target: { value: "2026-12-06" },
    });
    await switchLanguage(user, "my");
    expect(screen.getByLabelText(my.fromDate)).toHaveValue("2026-11-30");
    expect(screen.getByLabelText(my.toDate)).toHaveValue("2026-12-06");
    expect(mocks.summary).toHaveBeenLastCalledWith(getChurchWeek());
    await user.click(
      screen.getByRole("button", { name: my.weeklyFinanceApply }),
    );
    expect(mocks.summary).toHaveBeenLastCalledWith({
      start_date: "2026-11-30",
      end_date: "2026-12-06",
    });
  });

  it.each(["PASTOR", "ADMINISTRATOR"])(
    "translates the finance dashboard for %s without mixing currencies",
    async (role) => {
      const user = userEvent.setup();
      mount(role);
      expect(
        screen.getByRole("heading", { name: en.financeManagement }),
      ).toBeInTheDocument();
      expect(
        screen.getByText("900,719,925,474,099,312,345.20"),
      ).toBeInTheDocument();
      expect(screen.getByText("12.00")).toBeInTheDocument();
      await switchLanguage(user, "my");
      expect(
        screen.getByRole("heading", { name: my.financeManagement }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          formatFinanceAmount(summary.confirmed.donations.MMK, "my-MM"),
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText(formatFinanceAmount("12.00", "my-MM")),
      ).toBeInTheDocument();
      expect(screen.getByText("USD")).toBeInTheDocument();
      expect(screen.getByText(my.noTotals)).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: auditLabels.my.financial }),
      ).toHaveAttribute("href", "/finance/audit-history");
      await user.click(
        screen.getByRole("button", { name: my.manageDonations }),
      );
      expect(
        screen.getByRole("heading", { name: my.donationManagement }),
      ).toBeInTheDocument();
    },
  );
  it.each(["PASTOR", "ADMINISTRATOR"])(
    "translates donation records for %s and keeps donor privacy",
    async (role) => {
      const user = userEvent.setup();
      openDonations(role);
      await switchLanguage(user, "my");
      expect(
        screen.getByRole("heading", { name: my.donationManagement }),
      ).toBeInTheDocument();
      expect(screen.getAllByRole("cell", { name: category.name })).toHaveLength(
        3,
      );
      expect(
        screen.getAllByRole("cell", { name: pending.payment_method }),
      ).toHaveLength(3);
      expect(
        screen.getByText(`${formatFinanceAmount(pending.amount, "my-MM")} MMK`),
      ).toBeInTheDocument();
      expect(screen.queryByText("Private donor")).not.toBeInTheDocument();
      expect(screen.queryByText("Private note")).not.toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: my.edit })).toHaveLength(1);
      expect(screen.getAllByText(my.locked)).toHaveLength(2);
      expect(screen.getByText(my.anonymous)).toBeInTheDocument();
      expect(screen.getAllByText(my.authorised).length).toBeGreaterThan(0);
      expect(screen.getAllByText(my.rejected).length).toBeGreaterThan(0);
    },
  );
  it.each(["/finance", "/finance/donations"])(
    "denies Zone Leader access to %s",
    async (path) => {
      mount("ZONE_LEADER", path);
      expect(
        await screen.findByText("Forbidden test route"),
      ).toBeInTheDocument();
      expect(mocks.summary).not.toHaveBeenCalled();
      expect(mocks.donations).not.toHaveBeenCalled();
    },
  );
  it("preserves the donation draft and exact payload on language switching", async () => {
    const user = userEvent.setup();
    openDonations();
    await user.click(screen.getByRole("button", { name: en.recordDonation }));
    fireEvent.change(
      screen.getByLabelText(en.transactionDate, { exact: false }),
      { target: { value: "2026-12-03" } },
    );
    fireEvent.change(
      screen.getByRole("spinbutton", { name: new RegExp(en.donationAmount) }),
      { target: { value: pending.amount } },
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: new RegExp(en.donationCategory) }),
      category.id,
    );
    await user.type(
      screen.getByRole("textbox", { name: new RegExp(en.paymentMethod) }),
      pending.payment_method,
    );
    await user.type(
      screen.getByRole("textbox", { name: en.donorIdentity }),
      "မောင်မောင်",
    );
    await user.type(screen.getByLabelText(en.notes), "အလှူမှတ်ချက်");
    await switchLanguage(user, "my");
    expect(
      screen.getByRole("spinbutton", { name: new RegExp(my.donationAmount) }),
    ).toHaveValue(Number(pending.amount));
    expect(screen.getByRole("textbox", { name: my.donorIdentity })).toHaveValue(
      "မောင်မောင်",
    );
    await user.click(screen.getByRole("button", { name: my.saveDonation }));
    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith({
        transaction_date: "2026-12-03",
        amount: pending.amount,
        currency_code: "MMK",
        category_id: category.id,
        payment_method: pending.payment_method,
        is_anonymous: false,
        donor_identity: "မောင်မောင်",
        notes: "အလှူမှတ်ချက်",
      }),
    );
  });
  it("preserves anonymous donor handling and updates only the pending record", async () => {
    const user = userEvent.setup();
    openDonations("ADMINISTRATOR");
    await user.click(screen.getByRole("button", { name: en.edit }));
    await user.click(
      screen.getByRole("checkbox", { name: en.anonymousDonation }),
    );
    await switchLanguage(user, "my");
    expect(
      screen.queryByRole("textbox", { name: my.donorIdentity }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: my.saveChanges }));
    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith({
        id: pending.id,
        payload: {
          transaction_date: pending.transaction_date,
          amount: pending.amount,
          currency_code: pending.currency_code,
          category_id: pending.category_id,
          payment_method: pending.payment_method,
          is_anonymous: true,
          donor_identity: null,
          notes: pending.notes,
        },
      }),
    );
  });
  it("keeps filter codes and date-only values stable across language changes", async () => {
    const user = userEvent.setup();
    openDonations();
    await user.selectOptions(
      screen.getByRole("combobox", { name: en.status }),
      "PENDING",
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: en.category }),
      category.id,
    );
    fireEvent.change(screen.getByLabelText(en.fromDate), {
      target: { value: "2026-12-01" },
    });
    expect(mocks.donations).toHaveBeenLastCalledWith({
      status: "PENDING",
      category_id: category.id,
      start_date: "2026-12-01",
    });
    fireEvent.change(screen.getByLabelText(en.toDate), {
      target: { value: "2026-12-07" },
    });
    await switchLanguage(user, "my");
    expect(screen.getByLabelText(my.fromDate)).toHaveValue("2026-12-01");
    expect(screen.getByLabelText(my.toDate)).toHaveValue("2026-12-07");
    expect(mocks.donations).toHaveBeenLastCalledWith({
      status: "PENDING",
      category_id: category.id,
      start_date: "2026-12-01",
      end_date: "2026-12-07",
    });
    fireEvent.change(screen.getByLabelText(my.fromDate), {
      target: { value: "2026-12-08" },
    });
    expect(screen.getByLabelText(my.toDate)).toHaveValue("");
    await user.click(screen.getByRole("button", { name: my.clearFilters }));
    expect(mocks.donations).toHaveBeenLastCalledWith({});
  });
  it("does not submit when required donation fields are missing", async () => {
    const user = userEvent.setup();
    openDonations();
    await switchLanguage(user, "my");
    await user.click(screen.getByRole("button", { name: my.recordDonation }));
    expect(
      screen.getByRole("button", { name: my.saveDonation }),
    ).toBeDisabled();
    expect(screen.getByText(my.currencyHint)).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("retranslates known donation errors and suppresses unknown server details", async () => {
    const user = userEvent.setup();
    mocks.donations.mockReturnValue({
      ...query(undefined),
      isError: true,
      error: backendError(en.onlyPending),
    });
    openDonations();
    expect(screen.getByRole("alert")).toHaveTextContent(en.onlyPending);
    await switchLanguage(user, "my");
    expect(screen.getByRole("alert")).toHaveTextContent(my.onlyPending);
    expect(
      financeErrorMessage(
        backendError("Private donor details"),
        my.saveError,
        "my",
      ),
    ).toBe(my.saveError);
    expect(
      financeErrorMessage(
        backendError("Private donor details"),
        en.saveError,
        "en",
      ),
    ).toBe(en.saveError);
    expect(
      financeErrorMessage(
        backendError("Private donor details", 403),
        my.saveError,
        "my",
      ),
    ).toBe(my.accessDenied);
  });
  it("localizes loading and empty donation states", async () => {
    const user = userEvent.setup();
    const state = { ...query([]), isLoading: true };
    mocks.donations.mockReturnValue(state);
    openDonations();
    await switchLanguage(user, "my");
    expect(screen.getByText(my.loadingDonations)).toBeInTheDocument();
    state.isLoading = false;
    await switchLanguage(user, "en");
    expect(screen.getByText(en.noDonations)).toBeInTheDocument();
  });
  it("localizes summary failures and retry controls", async () => {
    const user = userEvent.setup();
    const refetch = vi.fn();
    mocks.summary.mockReturnValue({
      ...query(undefined),
      isError: true,
      refetch,
    });
    mount();
    await switchLanguage(user, "my");
    expect(screen.getByText(my.loadSummaryError)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: my.retry }));
    expect(refetch).toHaveBeenCalledOnce();
  });
  it("keeps matching resource keys, placeholders, precision and date semantics", () => {
    expect(Object.keys(my).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(my[key].match(/\{\w+\}/g)?.sort() ?? []).toEqual(
        en[key].match(/\{\w+\}/g)?.sort() ?? [],
      );
    }
    expect(formatFinanceAmount("900719925474099312345.200", "en")).toBe(
      "900,719,925,474,099,312,345.200",
    );
    expect(formatFinanceAmount("-0.01", "en")).toBe("-0.01");
    expect(formatFinanceAmount("invalid", "my-MM")).toBe("invalid");
    expect(formatFinanceDate("2026-02-30", "my-MM")).toBe("2026-02-30");
    expect(formatFinanceDate("2026-12-01", "en")).toBe(
      new Intl.DateTimeFormat("en", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date("2026-12-01T00:00:00Z")),
    );
    expect(formatFinanceMessage(en.pendingOne, { count: 1 }, "en")).toBe(
      "1 pending record",
    );
    expect(financeStatusLabel("AUTHORISED", my)).toBe(
      auditLabels.my.values.AUTHORISED,
    );
  });
});
