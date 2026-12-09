import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { ProtectedRoute } from "@/app/ProtectedRoute";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { settingsService } from "@/features/settings/services/settingsService";
import { FinancialTransactionHistoryPage } from "@/features/finance/pages/FinancialTransactionHistoryPage";
import { financeLabels } from "@/features/finance/i18n/financeLabels";
import { auditLabels } from "@/features/audit/i18n/auditLabels";
import { financeService } from "@/features/finance/services/financeService";
import { auditService } from "@/features/audit/services/auditService";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";
import { ROLE_ACCESS } from "@/permissions/roleAccess";
import type {
  Donation,
  FundTransaction,
  FinancialAdjustment,
  FinancialCategory,
  FinancialAuthorization,
  FinancialAuditRecord,
  PaginatedResponse,
} from "@/features/finance/types/finance.types";

const en = financeLabels.en;
const my = financeLabels.my;
const a = auditLabels.en;
const stamp = "2026-12-01T01:00:00Z";
const common = {
  transaction_date: "2026-12-01",
  category_id: "category-1",
  amount: "999999999999.30",
  currency_code: "MMK",
  notes: "Private source notes",
  status: "AUTHORISED" as const,
  created_by: "creator-1",
  updated_by: "updater-1",
  created_at: stamp,
  updated_at: stamp,
  authorised_at: stamp,
  authorised_by: "authoriser-1",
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
const adjustment: FinancialAdjustment = {
  id: "adjustment-1",
  donation_id: null,
  fund_transaction_id: fund.id,
  adjustment_type: "CORRECTION",
  amount_delta: "-2.10",
  reason: "စာရင်းပြင်ဆင်ချက်",
  status: "REJECTED",
  created_by: "creator-1",
  updated_by: "updater-1",
  created_at: stamp,
  updated_at: stamp,
};
const category: FinancialCategory = {
  id: "category-1",
  code: "GENERAL",
  name: "General fund",
  scope: "BOTH",
  description: null,
};
const decision: FinancialAuthorization = {
  id: "decision-1",
  donation_id: donation.id,
  fund_transaction_id: null,
  adjustment_id: null,
  decision: "AUTHORISE",
  reason: "အတည်ပြုသည်",
  decided_by: "decision-actor",
  decided_at: stamp,
  correlation_id: "correlation-1",
};
const event: FinancialAuditRecord = {
  id: "event-1",
  actor_id: "audit-actor",
  actor_email: null,
  entity_type: "Donation",
  entity_id: donation.id,
  action: "AUTHORISE",
  before_data: { donor_identity: "Private snapshot" },
  after_data: null,
  occurred_at: stamp,
  correlation_id: null,
};
const page = <T,>(results: T[]): PaginatedResponse<T> => ({
  count: results.length,
  next: null,
  previous: null,
  results,
});
let client: QueryClient;
async function mount(
  role: string | null = "PASTOR",
  path = "/finance/history",
) {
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
            <MemoryRouter initialEntries={[path]}>
              <Routes>
                <Route
                  element={
                    <ProtectedRoute allowedRoles={ROLE_ACCESS.finance} />
                  }
                >
                  <Route
                    path="/finance/history"
                    element={<FinancialTransactionHistoryPage />}
                  />
                </Route>
                <Route
                  path="/forbidden"
                  element={<p>Forbidden test route</p>}
                />
                <Route path="/login" element={<p>Login test route</p>} />
                <Route path="/finance" element={<p>Finance dashboard</p>} />
              </Routes>
            </MemoryRouter>
          </LanguageProvider>
        </AuthContext.Provider>
      </QueryClientProvider>,
    );
  });
}
async function openRecord(id: string) {
  const cell = await screen.findByRole("cell", { name: id });
  await userEvent.click(
    within(cell.closest("tr")!).getByRole("button", { name: en.historyView }),
  );
}
async function kind(value: string) {
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: en.authRecordType }),
    value,
  );
}
beforeEach(() => {
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  vi.spyOn(settingsService, "getPreferences").mockResolvedValue({
    preferred_language: "en",
  });
  vi.spyOn(settingsService, "updateLanguage").mockImplementation(
    async (language) => ({ preferred_language: language }),
  );
  vi.spyOn(financeService, "getDonations").mockResolvedValue([donation]);
  vi.spyOn(financeService, "getFundTransactions").mockResolvedValue([fund]);
  vi.spyOn(financeService, "getFinancialCategories").mockResolvedValue([
    category,
  ]);
  vi.spyOn(financeService, "getAdjustments").mockImplementation(
    async (params = {}) => (params.donation_id ? [] : [adjustment]),
  );
  vi.spyOn(financeService, "getDonation").mockResolvedValue(donation);
  vi.spyOn(financeService, "getFundTransaction").mockResolvedValue(fund);
  vi.spyOn(financeService, "getAdjustment").mockResolvedValue(adjustment);
  vi.spyOn(auditService, "getAuthorizationHistory").mockImplementation(
    async (target) => page(target.entity_type === "Donation" ? [decision] : []),
  );
  vi.spyOn(auditService, "getFinancialHistory").mockImplementation(
    async (params) => page(params.entity_type === "Donation" ? [event] : []),
  );
});
afterEach(() => {
  cleanup();
  client?.clear();
  vi.restoreAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

describe("Financial transaction history", () => {
  it("opens history with the selected overview dates", async () => {
    await mount(
      "PASTOR",
      "/finance/history?start_date=2026-11-30&end_date=2026-12-06",
    );
    await waitFor(() =>
      expect(financeService.getDonations).toHaveBeenLastCalledWith({
        start_date: "2026-11-30",
        end_date: "2026-12-06",
      }),
    );
    expect(screen.getByLabelText(en.fromDate)).toHaveValue("2026-11-30");
    expect(screen.getByLabelText(en.toDate)).toHaveValue("2026-12-06");
    await kind("FundTransaction");
    await waitFor(() =>
      expect(financeService.getFundTransactions).toHaveBeenLastCalledWith({
        start_date: "2026-11-30",
        end_date: "2026-12-06",
      }),
    );
  });
  it("ignores an invalid date range in the history URL", async () => {
    await mount(
      "PASTOR",
      "/finance/history?start_date=2026-12-06&end_date=2026-11-30",
    );
    await waitFor(() =>
      expect(financeService.getDonations).toHaveBeenLastCalledWith({}),
    );
    expect(screen.getByLabelText(en.fromDate)).toHaveValue("");
  });

  it.each(["PASTOR", "ADMINISTRATOR"])(
    "allows %s to view source records without exposing donor data",
    async (role) => {
      await mount(role);
      expect(
        await screen.findByRole("cell", { name: "999,999,999,999.30 MMK" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("cell", { name: en.authorised }),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(donation.donor_identity!),
      ).not.toBeInTheDocument();
      expect(screen.queryByText(donation.notes!)).not.toBeInTheDocument();
      expect(financeService.getFundTransactions).not.toHaveBeenCalled();
    },
  );
  it.each(["ZONE_LEADER", null])(
    "denies %s before any finance query",
    async (role) => {
      await mount(role);
      expect(
        await screen.findByText(
          role ? "Forbidden test route" : "Login test route",
        ),
      ).toBeInTheDocument();
      expect(financeService.getDonations).not.toHaveBeenCalled();
      expect(financeService.getFinancialCategories).not.toHaveBeenCalled();
    },
  );
  it("uses supported server filters and retains dates when switching source type", async () => {
    await mount();
    await screen.findByRole("cell", { name: donation.id });
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: en.status }),
      "AUTHORISED",
    );
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: en.category })).toBeEnabled(),
    );
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: en.category }),
      category.id,
    );
    fireEvent.change(screen.getByLabelText(en.fromDate), {
      target: { value: "2026-12-01" },
    });
    fireEvent.change(screen.getByLabelText(en.toDate), {
      target: { value: "2026-12-05" },
    });
    await waitFor(() =>
      expect(financeService.getDonations).toHaveBeenLastCalledWith({
        status: "AUTHORISED",
        category_id: category.id,
        start_date: "2026-12-01",
        end_date: "2026-12-05",
      }),
    );
    await kind("FundTransaction");
    expect(
      await screen.findByRole("cell", { name: "32.10 USD" }),
    ).toBeInTheDocument();
    expect(financeService.getFundTransactions).toHaveBeenLastCalledWith({
      start_date: "2026-12-01",
      end_date: "2026-12-05",
    });
    expect(screen.getByLabelText(en.fromDate)).toHaveValue("2026-12-01");
  });
  it("does not submit an inverted date range", async () => {
    await mount();
    fireEvent.change(screen.getByLabelText(en.fromDate), {
      target: { value: "2026-12-05" },
    });
    await waitFor(() =>
      expect(financeService.getDonations).toHaveBeenLastCalledWith({
        start_date: "2026-12-05",
      }),
    );
    fireEvent.change(screen.getByLabelText(en.toDate), {
      target: { value: "2026-12-01" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(a.invalidRange);
    expect(financeService.getDonations).not.toHaveBeenCalledWith({
      start_date: "2026-12-05",
      end_date: "2026-12-01",
    });
    await userEvent.click(
      screen.getByRole("button", { name: en.clearFilters }),
    );
    expect(
      await screen.findByRole("cell", { name: donation.id }),
    ).toBeInTheDocument();
  });
  it("shows exact record metadata, decision reason and audit actor without exposing snapshots", async () => {
    await mount();
    await openRecord(donation.id);
    expect(await screen.findByText("creator-1")).toBeInTheDocument();
    expect(await screen.findByText(decision.reason!)).toBeInTheDocument();
    expect(screen.getByText("decision-actor")).toBeInTheDocument();
    expect(await screen.findByText("audit-actor")).toBeInTheDocument();
    expect(auditService.getAuthorizationHistory).toHaveBeenCalledWith(
      { entity_type: "Donation", entity_id: donation.id },
      1,
      getAuthSessionVersion(),
      expect.any(AbortSignal),
    );
    expect(auditService.getFinancialHistory).toHaveBeenCalledWith(
      {
        entity_type: "Donation",
        entity_id: donation.id,
        page: 1,
        page_size: 20,
      },
      getAuthSessionVersion(),
      expect.any(AbortSignal),
    );
    expect(screen.queryByText("Private snapshot")).not.toBeInTheDocument();
    expect(screen.queryByText("Private donor")).not.toBeInTheDocument();
    expect(screen.queryByText("Private source notes")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: en.authSubmit }),
    ).not.toBeInTheDocument();
  });
  it("follows linked adjustments and resolves currency from the original record", async () => {
    await mount();
    await kind("FundTransaction");
    await openRecord(fund.id);
    const linked = await screen.findByRole("region", {
      name: en.historyLinked,
    });
    await userEvent.click(
      await within(linked).findByRole("button", { name: en.historyView }),
    );
    expect(await screen.findByText("-2.10 USD")).toBeInTheDocument();
    expect(screen.getByText(adjustment.reason)).toBeInTheDocument();
    expect(financeService.getAdjustment).toHaveBeenCalledWith(adjustment.id);
    await userEvent.click(
      await screen.findByRole("button", { name: en.historyOpenOriginal }),
    );
    expect(
      await screen.findByRole("region", { name: en.historyLinked }),
    ).toBeInTheDocument();
    expect(financeService.getFundTransaction).toHaveBeenCalledWith(fund.id);
  });
  it("filters adjustments by UTC creation date without sending unsupported filters", async () => {
    await mount();
    await kind("FinancialAdjustment");
    expect(
      await screen.findByRole("cell", { name: adjustment.id }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: en.category }),
    ).not.toBeInTheDocument();
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: en.status }),
      "REJECTED",
    );
    fireEvent.change(screen.getByLabelText(en.fromDate), {
      target: { value: "2026-12-02" },
    });
    expect(await screen.findByText(en.historyEmpty)).toBeInTheDocument();
    expect(financeService.getAdjustments).toHaveBeenLastCalledWith({
      status: "REJECTED",
    });
  });
  it("reuses decision pagination and preserves selected record", async () => {
    vi.mocked(auditService.getAuthorizationHistory).mockImplementation(
      async (_target, number) =>
        number === 1
          ? { ...page([decision]), count: 2, next: "next" }
          : {
              ...page([
                { ...decision, id: "decision-2", reason: "Second decision" },
              ]),
              count: 2,
              previous: "previous",
            },
    );
    await mount();
    await openRecord(donation.id);
    const section = await screen.findByRole("region", { name: a.decisions });
    await userEvent.click(
      await within(section).findByRole("button", { name: a.next }),
    );
    expect(await screen.findByText("Second decision")).toBeInTheDocument();
    expect(auditService.getAuthorizationHistory).toHaveBeenLastCalledWith(
      { entity_type: "Donation", entity_id: donation.id },
      2,
      getAuthSessionVersion(),
      expect.any(AbortSignal),
    );
  });
  it("retains filters and selected record across Burmese language switching", async () => {
    await mount();
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: en.status }),
      "AUTHORISED",
    );
    await openRecord(donation.id);
    await screen.findByText(decision.reason!);
    const selector = screen.getByRole("combobox", {
      name: translations.en.common.language,
    });
    await waitFor(() => expect(selector).toBeEnabled());
    await userEvent.selectOptions(selector, "my");
    expect(
      await screen.findByRole("heading", { name: my.historyManagement }),
    ).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: my.status })).toHaveValue(
      "AUTHORISED",
    );
    expect(screen.getByText(decision.reason!)).toBeInTheDocument();
  });
  it("recovers from list errors using explicit retry", async () => {
    vi.mocked(financeService.getDonations).mockRejectedValueOnce(
      new Error("Private server detail"),
    );
    await mount();
    expect(await screen.findByRole("alert")).toHaveTextContent(en.historyError);
    expect(screen.queryByText("Private server detail")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: en.tryAgain }));
    expect(
      await screen.findByRole("cell", { name: donation.id }),
    ).toBeInTheDocument();
  });
  it("does not display records after a forbidden response", async () => {
    vi.mocked(financeService.getDonations).mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 403 },
    });
    await mount();
    expect(await screen.findByRole("alert")).toHaveTextContent(en.accessDenied);
    expect(
      screen.queryByRole("cell", { name: donation.id }),
    ).not.toBeInTheDocument();
  });
});
