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
import {
  FinancialAdjustmentManagementPage,
  validAdjustmentAmount,
} from "@/features/finance/pages/FinancialAdjustmentManagementPage";
import { financeLabels } from "@/features/finance/i18n/financeLabels";
import { financeService } from "@/features/finance/services/financeService";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";
import { ROLE_ACCESS } from "@/permissions/roleAccess";
import type {
  Donation,
  FundTransaction,
  FinancialAdjustment,
  FinancialCategory,
} from "@/features/finance/types/finance.types";

const en = financeLabels.en;
const my = financeLabels.my;
const stamp = "2026-12-01T01:00:00Z";
const common = {
  transaction_date: "2026-12-01",
  category_id: "category-1",
  amount: "999999999999.30",
  currency_code: "MMK",
  notes: "Private notes",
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
const pending: FinancialAdjustment = {
  id: "adjustment-1",
  donation_id: donation.id,
  fund_transaction_id: null,
  adjustment_type: "CORRECTION",
  amount_delta: "-2.10",
  reason: "မူလ မှတ်ချက်",
  status: "PENDING",
  created_by: "creator-1",
  updated_by: null,
  created_at: stamp,
  updated_at: stamp,
};
const decided: FinancialAdjustment = {
  ...pending,
  id: "adjustment-2",
  status: "AUTHORISED",
  amount_delta: "1.00",
};
const category: FinancialCategory = {
  id: "category-1",
  code: "GENERAL",
  name: "General fund",
  scope: "BOTH",
  description: null,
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
            <MemoryRouter initialEntries={["/finance/adjustments"]}>
              <Routes>
                <Route
                  element={
                    <ProtectedRoute allowedRoles={ROLE_ACCESS.finance} />
                  }
                >
                  <Route
                    path="/finance/adjustments"
                    element={<FinancialAdjustmentManagementPage />}
                  />
                </Route>
                <Route
                  path="/forbidden"
                  element={<p>Forbidden test route</p>}
                />
                <Route path="/login" element={<p>Login test route</p>} />
                <Route path="/finance" element={<p>Finance dashboard</p>} />
                <Route
                  path="/finance/authorisations"
                  element={<p>Authorization workspace</p>}
                />
              </Routes>
            </MemoryRouter>
          </LanguageProvider>
        </AuthContext.Provider>
      </QueryClientProvider>,
    );
  });
}
async function selectSource(id = donation.id) {
  const select = screen.getByRole("combobox", {
    name: en.adjustmentSelectSource,
  });
  await waitFor(() => expect(select).toBeEnabled());
  await userEvent.selectOptions(select, id);
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: en.adjustmentCreate }),
    ).toBeEnabled(),
  );
}
async function openCreate() {
  await userEvent.click(
    screen.getByRole("button", { name: en.adjustmentCreate }),
  );
}
function fill(amount: string, reason: string) {
  fireEvent.change(screen.getByRole("textbox", { name: en.authDelta }), {
    target: { value: amount },
  });
  fireEvent.change(screen.getByLabelText(en.authAdjustmentReason), {
    target: { value: reason },
  });
}
async function confirm() {
  await userEvent.click(
    screen.getByRole("checkbox", { name: en.adjustmentConfirm }),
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
  vi.spyOn(financeService, "getDonations").mockResolvedValue([
    donation,
    { ...donation, id: "not-authorised", status: "PENDING" },
  ]);
  vi.spyOn(financeService, "getFundTransactions").mockResolvedValue([fund]);
  vi.spyOn(financeService, "getFinancialCategories").mockResolvedValue([
    category,
  ]);
  vi.spyOn(financeService, "getAdjustments").mockImplementation(
    async (params = {}) =>
      params.donation_id
        ? [
            pending,
            decided,
            { ...decided, id: "rejected-1", status: "REJECTED" },
          ]
        : [],
  );
  vi.spyOn(financeService, "createAdjustment").mockResolvedValue(pending);
  vi.spyOn(financeService, "updateAdjustment").mockResolvedValue(pending);
});
afterEach(() => {
  cleanup();
  client?.clear();
  vi.restoreAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

describe("Financial adjustments", () => {
  it.each(["PASTOR", "ADMINISTRATOR"])(
    "allows %s to select only authorised originals and locks decided adjustments",
    async (role) => {
      await mount(role);
      await selectSource();
      expect(financeService.getDonations).toHaveBeenCalledWith({
        status: "AUTHORISED",
      });
      expect(
        within(
          screen.getByRole("combobox", { name: en.adjustmentSelectSource }),
        ).queryByRole("option", { name: /not-authorised/ }),
      ).not.toBeInTheDocument();
      expect(screen.getAllByText(en.locked)).toHaveLength(2);
      expect(screen.getAllByRole("button", { name: en.edit })).toHaveLength(1);
      expect(screen.queryByText("Private donor")).not.toBeInTheDocument();
      expect(screen.queryByText("Private notes")).not.toBeInTheDocument();
    },
  );
  it.each(["ZONE_LEADER", null])(
    "denies %s before finance reads",
    async (role) => {
      await mount(role);
      expect(
        await screen.findByText(
          role ? "Forbidden test route" : "Login test route",
        ),
      ).toBeInTheDocument();
      expect(financeService.getDonations).not.toHaveBeenCalled();
      expect(financeService.getAdjustments).not.toHaveBeenCalled();
    },
  );
  it("requires confirmation and creates a correction with exact signed decimal and one target", async () => {
    await mount();
    await selectSource();
    await openCreate();
    fill("999999999999.30", "  ပြင်ဆင်ချက်  ");
    expect(
      screen.getByRole("button", { name: en.adjustmentSave }),
    ).toBeDisabled();
    await confirm();
    await userEvent.click(
      screen.getByRole("button", { name: en.adjustmentSave }),
    );
    await waitFor(() =>
      expect(financeService.createAdjustment).toHaveBeenCalledWith({
        donation_id: donation.id,
        adjustment_type: "CORRECTION",
        amount_delta: "999999999999.30",
        reason: "ပြင်ဆင်ချက်",
      }),
    );
    expect(await screen.findByText(en.adjustmentSaved)).toBeInTheDocument();
    expect(
      vi.mocked(financeService.getAdjustments).mock.calls.length,
    ).toBeGreaterThanOrEqual(2);
  });
  it("creates a linked fund reversal without sending currency or status", async () => {
    await mount();
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: en.authRecordType }),
      "FundTransaction",
    );
    await selectSource(fund.id);
    await openCreate();
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: en.authAdjustmentType }),
      "REVERSAL",
    );
    fill("-12.10", "Reverse duplicate");
    await confirm();
    await userEvent.click(
      screen.getByRole("button", { name: en.adjustmentSave }),
    );
    await waitFor(() =>
      expect(financeService.createAdjustment).toHaveBeenCalledWith({
        fund_transaction_id: fund.id,
        adjustment_type: "REVERSAL",
        amount_delta: "-12.10",
        reason: "Reverse duplicate",
      }),
    );
  });
  it("edits only amount and reason of a pending adjustment", async () => {
    await mount();
    await selectSource();
    await userEvent.click(screen.getByRole("button", { name: en.edit }));
    expect(
      screen.getByRole("combobox", { name: en.authAdjustmentType }),
    ).toBeDisabled();
    fill("-3.20", "Updated reason");
    await confirm();
    await userEvent.click(screen.getByRole("button", { name: en.saveChanges }));
    await waitFor(() =>
      expect(financeService.updateAdjustment).toHaveBeenCalledWith(pending.id, {
        amount_delta: "-3.20",
        reason: "Updated reason",
      }),
    );
    expect(financeService.createAdjustment).not.toHaveBeenCalled();
  });
  it.each(["0", "-0.00", "1.001", "1e2", "1000000000000", "NaN", ""])(
    "rejects invalid adjustment amount %s",
    (amount) => expect(validAdjustmentAmount(amount)).toBe(false),
  );
  it("requires a nonblank reason and resets confirmation after draft changes", async () => {
    await mount();
    await selectSource();
    await openCreate();
    fill("-2.10", "   ");
    expect(
      screen.getByRole("checkbox", { name: en.adjustmentConfirm }),
    ).toBeDisabled();
    fill("-2.10", "Reason");
    await confirm();
    fill("-3.10", "Reason");
    expect(
      screen.getByRole("button", { name: en.adjustmentSave }),
    ).toBeDisabled();
    expect(financeService.createAdjustment).not.toHaveBeenCalled();
  });
  it("preserves Unicode draft and currency when switching to Burmese", async () => {
    await mount();
    await selectSource();
    await openCreate();
    fill("-2.10", "ပြင်ဆင်ချက်");
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: translations.en.common.language }),
      "my",
    );
    expect(
      await screen.findByRole("heading", { name: my.adjustmentManagement }),
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: my.authDelta })).toHaveValue(
      "-2.10",
    );
    expect(screen.getByLabelText(my.authAdjustmentReason)).toHaveValue(
      "ပြင်ဆင်ချက်",
    );
    await userEvent.click(
      screen.getByRole("checkbox", { name: my.adjustmentConfirm }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: my.adjustmentSave }),
    );
    await waitFor(() =>
      expect(financeService.createAdjustment).toHaveBeenCalledWith({
        donation_id: donation.id,
        adjustment_type: "CORRECTION",
        amount_delta: "-2.10",
        reason: "ပြင်ဆင်ချက်",
      }),
    );
  });
  it("retains failed drafts and requires refresh and new confirmation", async () => {
    vi.mocked(financeService.createAdjustment).mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 400, data: { detail: "Private backend detail" } },
    });
    await mount();
    await selectSource();
    await openCreate();
    fill("-2.10", "Reason");
    await confirm();
    await userEvent.click(
      screen.getByRole("button", { name: en.adjustmentSave }),
    );
    expect(await screen.findByText(en.adjustmentSaveError)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: en.authDelta })).toHaveValue(
      "-2.10",
    );
    expect(
      screen.getByRole("button", { name: en.adjustmentSave }),
    ).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: en.authRefresh }));
    await waitFor(() =>
      expect(
        screen.getByRole("checkbox", { name: en.adjustmentConfirm }),
      ).toBeEnabled(),
    );
    expect(
      screen.getByRole("button", { name: en.adjustmentSave }),
    ).toBeDisabled();
  });
});
