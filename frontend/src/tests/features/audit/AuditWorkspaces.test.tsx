import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import { ROLE_CODES } from "@/auth/auth.types";
import { clearAuthTokens, getAuthSessionVersion } from "@/auth/tokenStore";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { useLanguage } from "@/i18n/useLanguage";
import { LANGUAGE_STORAGE_KEY } from "@/i18n/config";
import { GeneralAuditLogsPage } from "@/features/administration/pages/GeneralAuditLogsPage";
import { FinancialAuditHistoryPage } from "@/features/finance/pages/FinancialAuditHistoryPage";
import { auditService } from "@/features/audit/services/auditService";
import { auditLabels } from "@/features/audit/i18n/auditLabels";
import type { AuditMetadata } from "@/features/audit/types/audit.types";
import type {
  FinancialAuditRecord,
  FinancialAuthorization,
  PaginatedResponse,
} from "@/features/finance/types/finance.types";

const l = auditLabels.en;
const metadata: AuditMetadata = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  actor_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  entity_type: "ChurchInformation",
  entity_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  action: "UPDATE",
  occurred_at: "2026-12-07T09:00:00.123456Z",
  correlation_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
};
const financial: FinancialAuditRecord = {
  ...metadata,
  entity_type: "Donation",
  actor_email: "reviewer@example.com",
  before_data: {
    amount: "1000.00",
    currency_code: "MMK",
    status: "PENDING",
    payment_method: "CASH",
    donor_identity: "Private donor",
  },
  after_data: { amount: "1500.00", currency_code: "MMK", status: "AUTHORISED" },
};
const decision: FinancialAuthorization = {
  id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  donation_id: metadata.entity_id,
  fund_transaction_id: null,
  adjustment_id: null,
  decision: "AUTHORISE",
  decided_by: metadata.actor_id!,
  decided_at: "2026-12-07T09:01:00Z",
  reason: "အလှူငွေ အတည်ပြုချက်",
  correlation_id: null,
};
function response<T>(
  results: T[],
  next: string | null = null,
  previous: string | null = null,
): PaginatedResponse<T> {
  return { count: results.length, next, previous, results };
}
let queryClient: QueryClient;
function LanguageToggle() {
  const { language, setLanguage } = useLanguage();
  return (
    <button
      type="button"
      onClick={() => setLanguage(language === "en" ? "my" : "en")}
    >
      Switch test language
    </button>
  );
}
function tree(
  mode: "general" | "financial",
  roles: string[] | null,
  account = "audit-user",
) {
  return (
    <AuthContext.Provider
      value={{
        user: roles
          ? { id: account, email: "reviewer@example.com", roles }
          : null,
        isAuthenticated: roles !== null,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <LanguageToggle />
          <MemoryRouter>
            {mode === "general" ? (
              <GeneralAuditLogsPage />
            ) : (
              <FinancialAuditHistoryPage />
            )}
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>
    </AuthContext.Provider>
  );
}
function mount(
  mode: "general" | "financial",
  roles: string[] | null = [ROLE_CODES.ADMINISTRATOR],
) {
  const view = render(tree(mode, roles));
  return { ...view, user: userEvent.setup() };
}
beforeEach(() => {
  localStorage.clear();
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  vi.spyOn(auditService, "getGeneralHistory").mockResolvedValue(
    response([metadata]),
  );
  vi.spyOn(auditService, "getFinancialHistory").mockResolvedValue(
    response([financial]),
  );
  vi.spyOn(auditService, "getAuthorizationHistory").mockResolvedValue(
    response([decision]),
  );
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.lang = "en";
});

describe("Bilingual audit workspaces", () => {
  it("loads general metadata without showing snapshots or requesting decisions", async () => {
    const { user } = mount("general");
    await user.click(await screen.findByRole("button", { name: l.details }));
    expect(
      within(screen.getByRole("region", { name: l.event })).getByText(
        metadata.correlation_id!,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: l.snapshot }),
    ).not.toBeInTheDocument();
    expect(auditService.getAuthorizationHistory).not.toHaveBeenCalled();
  });
  it("applies filters, validates UUIDs and resets page", async () => {
    const { user } = mount("general");
    await screen.findByRole("button", { name: l.details });
    await user.type(screen.getByLabelText(l.actor_id), "bad");
    await user.click(screen.getByRole("button", { name: l.apply }));
    expect(screen.getByText(l.invalidUuid)).toBeInTheDocument();
    expect(auditService.getGeneralHistory).toHaveBeenCalledTimes(1);
    await user.clear(screen.getByLabelText(l.actor_id));
    await user.type(screen.getByLabelText(l.entity_type), "ChurchInformation");
    await user.selectOptions(screen.getByLabelText(l.action), "UPDATE");
    await user.click(screen.getByRole("button", { name: l.apply }));
    await waitFor(() =>
      expect(auditService.getGeneralHistory).toHaveBeenLastCalledWith(
        {
          entity_type: "ChurchInformation",
          action: "UPDATE",
          page: 1,
          page_size: 20,
        },
        getAuthSessionVersion(),
        expect.any(AbortSignal),
      ),
    );
    await user.click(screen.getByRole("button", { name: l.reset }));
    await waitFor(() =>
      expect(auditService.getGeneralHistory).toHaveBeenLastCalledWith(
        { page: 1, page_size: 20 },
        getAuthSessionVersion(),
        expect.any(AbortSignal),
      ),
    );
  });
  it("paginates using the known API rather than a returned URL", async () => {
    vi.mocked(auditService.getGeneralHistory)
      .mockResolvedValueOnce(response([metadata], "https://example.com/page2"))
      .mockResolvedValueOnce(response([], null, "previous"));
    const { user } = mount("general");
    await screen.findByRole("button", { name: l.details });
    await user.click(screen.getByRole("button", { name: l.next }));
    expect(await screen.findByText(l.empty)).toBeInTheDocument();
    expect(auditService.getGeneralHistory).toHaveBeenLastCalledWith(
      { page: 2, page_size: 20 },
      getAuthSessionVersion(),
      expect.any(AbortSignal),
    );
  });
  it.each([
    ["general", ROLE_CODES.PASTOR],
    ["general", ROLE_CODES.ZONE_LEADER],
    ["financial", ROLE_CODES.ZONE_LEADER],
  ] as const)("denies %s to %s without API requests", (mode, role) => {
    mount(mode, [role]);
    expect(screen.getByRole("alert")).toHaveTextContent(l.denied);
    expect(auditService.getGeneralHistory).not.toHaveBeenCalled();
    expect(auditService.getFinancialHistory).not.toHaveBeenCalled();
  });
  it("denies anonymous and roleless accounts without fetching", () => {
    const view = mount("general", null);
    expect(screen.getByRole("alert")).toHaveTextContent(l.denied);
    view.rerender(tree("financial", []));
    expect(screen.getByRole("alert")).toHaveTextContent(l.denied);
    expect(auditService.getGeneralHistory).not.toHaveBeenCalled();
    expect(auditService.getFinancialHistory).not.toHaveBeenCalled();
  });
  it("shows financial comparison and fetches decisions only for the chosen target", async () => {
    const { user } = mount("financial", [ROLE_CODES.PASTOR]);
    await user.click(await screen.findByRole("button", { name: l.details }));
    const comparison = screen.getByRole("region", { name: l.snapshot });
    expect(within(comparison).getByText("1,500.00")).toBeInTheDocument();
    expect(
      within(comparison).getByText(l.unavailableComparison),
    ).toBeInTheDocument();
    expect(screen.queryByText("Private donor")).not.toBeInTheDocument();
    expect(auditService.getAuthorizationHistory).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: l.showDecisions }));
    expect(await screen.findByText(decision.reason!)).toBeInTheDocument();
    expect(auditService.getAuthorizationHistory).toHaveBeenCalledWith(
      { entity_type: "Donation", entity_id: financial.entity_id },
      1,
      getAuthSessionVersion(),
      expect.any(AbortSignal),
    );
  });
  it("uses Burmese labels without translating stored reasons", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "my");
    const { user } = mount("financial");
    const my = auditLabels.my;
    expect(
      screen.getByRole("heading", { name: my.financial }),
    ).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: my.details }));
    await user.click(screen.getByRole("button", { name: my.showDecisions }));
    expect(await screen.findByText(decision.reason!)).toBeInTheDocument();
  });
  it("switches language without clearing the selected event or refetching its data", async () => {
    const { user } = mount("financial");
    await user.click(await screen.findByRole("button", { name: l.details }));
    await user.click(
      screen.getByRole("button", { name: "Switch test language" }),
    );
    expect(
      screen.getByRole("heading", { name: auditLabels.my.financial }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: auditLabels.my.snapshot }),
    ).toBeInTheDocument();
    expect(auditService.getFinancialHistory).toHaveBeenCalledTimes(1);
  });
  it("paginates decisions for the selected target and handles an empty page", async () => {
    vi.mocked(auditService.getAuthorizationHistory)
      .mockResolvedValueOnce(response([decision], "next"))
      .mockResolvedValueOnce(response([], null, "previous"));
    const { user } = mount("financial");
    await user.click(await screen.findByRole("button", { name: l.details }));
    await user.click(screen.getByRole("button", { name: l.showDecisions }));
    await screen.findByText(decision.reason!);
    await user.click(
      within(screen.getByRole("region", { name: l.decisions })).getByRole(
        "button",
        { name: l.next },
      ),
    );
    expect(await screen.findByText(l.noDecisions)).toBeInTheDocument();
    expect(auditService.getAuthorizationHistory).toHaveBeenLastCalledWith(
      { entity_type: "Donation", entity_id: financial.entity_id },
      2,
      getAuthSessionVersion(),
      expect.any(AbortSignal),
    );
  });
  it("hides cached snapshots after a forbidden refresh", async () => {
    const { user } = mount("financial");
    await user.click(await screen.findByRole("button", { name: l.details }));
    vi.mocked(auditService.getFinancialHistory).mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 403 },
    });
    await user.click(screen.getByRole("button", { name: l.refresh }));
    expect(await screen.findByRole("alert")).toHaveTextContent(l.denied);
    expect(screen.queryByText("1,500.00")).not.toBeInTheDocument();
  });
  it("hides financial snapshots when decision-history access is denied", async () => {
    vi.mocked(auditService.getAuthorizationHistory).mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 403 },
    });
    const { user } = mount("financial");
    await user.click(await screen.findByRole("button", { name: l.details }));
    await user.click(screen.getByRole("button", { name: l.showDecisions }));
    expect(await screen.findByRole("alert")).toHaveTextContent(l.denied);
    expect(
      screen.queryByRole("region", { name: l.snapshot }),
    ).not.toBeInTheDocument();
  });
  it("isolates account switching and removes obsolete inactive audit queries", async () => {
    const { user, rerender } = mount("financial");
    await user.click(await screen.findByRole("button", { name: l.details }));
    vi.mocked(auditService.getFinancialHistory).mockResolvedValueOnce(
      response([]),
    );
    clearAuthTokens();
    rerender(tree("financial", [ROLE_CODES.PASTOR], "different-account"));
    expect(screen.queryByText("1,500.00")).not.toBeInTheDocument();
    expect(await screen.findByText(l.empty)).toBeInTheDocument();
    await waitFor(() =>
      expect(
        queryClient
          .getQueryCache()
          .findAll({ queryKey: ["finance", "audit-history"] }),
      ).toHaveLength(1),
    );
  });
});
