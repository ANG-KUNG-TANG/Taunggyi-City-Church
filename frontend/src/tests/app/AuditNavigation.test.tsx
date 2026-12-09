import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRouter } from "@/app/router";
import { AuthContext } from "@/auth/AuthContext";
import { ROLE_CODES } from "@/auth/auth.types";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";
import { auditLabels } from "@/features/audit/i18n/auditLabels";
import { auditService } from "@/features/audit/services/auditService";
import { settingsService } from "@/features/settings/services/settingsService";
import { administrationService } from "@/features/administration/services/administrationService";
import { financeService } from "@/features/finance/services/financeService";
import type { AuditMetadata } from "@/features/audit/types/audit.types";
import type { FinancialAuditRecord } from "@/features/finance/types/finance.types";

const admin = ROLE_CODES.ADMINISTRATOR;
const pastor = ROLE_CODES.PASTOR;
const leader = ROLE_CODES.ZONE_LEADER;
const generalPath = "/administration/audit-logs";
const financialPath = "/finance/audit-history";
const metadata: AuditMetadata = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  actor_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  entity_type: "ChurchInformation",
  entity_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  action: "UPDATE",
  occurred_at: "2026-12-07T09:00:00.123456Z",
  correlation_id: null,
};
const financial: FinancialAuditRecord = {
  ...metadata,
  entity_type: "Donation",
  actor_email: "reviewer@example.com",
  before_data: { amount: "1000.00" },
  after_data: { amount: "1500.00" },
};
function response<T>(results: T[]) {
  return { count: results.length, next: null, previous: null, results };
}
let queryClient: QueryClient;
function tree(roles: string[] | null, id = "audit-navigation-user") {
  return (
    <AuthContext.Provider
      value={{
        user: roles ? { id, email: "reviewer@example.com", roles } : null,
        isAuthenticated: roles !== null,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn().mockResolvedValue(undefined),
      }}
    >
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <AppRouter />
        </LanguageProvider>
      </QueryClientProvider>
    </AuthContext.Provider>
  );
}
function mount(path: string, roles: string[] | null = [admin]) {
  window.history.replaceState({}, "", path);
  return { ...render(tree(roles)), user: userEvent.setup() };
}
beforeEach(() => {
  localStorage.clear();
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  vi.spyOn(auditService, "getGeneralHistory").mockResolvedValue(
    response([metadata]),
  );
  vi.spyOn(auditService, "getFinancialHistory").mockResolvedValue(
    response([financial]),
  );
  vi.spyOn(auditService, "getAuthorizationHistory").mockResolvedValue(
    response([]),
  );
  vi.spyOn(administrationService, "getSummary").mockResolvedValue({
    staff: { total: 3, active: 3, inactive: 0 },
    roles: [admin, pastor, leader],
    audit_events: 1,
    system: {
      application: "Taunggyi City Church",
      api_version: "v1",
      timezone: "UTC",
      server_time: "2026-12-07T09:00:00Z",
      database_engine: "postgresql",
    },
  });
  vi.spyOn(financeService, "getFinancialSummary").mockResolvedValue({
    start_date: null,
    end_date: null,
    confirmed: { donations: {}, fund_income: {}, fund_expenses: {} },
  });
  vi.spyOn(financeService, "getPendingAuthorisationsReport").mockResolvedValue({
    start_date: null,
    end_date: null,
    pending: { donations: [], fund_transactions: [], adjustments: [] },
  });
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.lang = "en";
  window.history.replaceState({}, "", "/");
});

describe("Protected audit navigation", () => {
  it.each([
    [generalPath, [admin], "general"],
    [financialPath, [admin], "financial"],
    [financialPath, [pastor], "financial"],
    [generalPath, [pastor, admin], "general"],
  ] as const)(
    "allows %s for eligible role set %j",
    async (path, roles, mode) => {
      mount(path, [...roles]);
      const main = screen.getByRole("main");
      expect(
        await within(main).findByRole("heading", {
          name: auditLabels.en[mode],
        }),
      ).toBeInTheDocument();
      expect(
        await within(main).findByRole("button", {
          name: auditLabels.en.details,
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("navigation", { name: "Main Menu" }),
      ).toBeInTheDocument();
      expect(window.location.pathname).toBe(path);
      expect(auditService.getAuthorizationHistory).not.toHaveBeenCalled();
    },
  );
  it.each([
    [generalPath, [pastor]],
    [generalPath, [leader]],
    [financialPath, [leader]],
    [generalPath, []],
    [financialPath, []],
  ] as const)("denies %s to %j", async (path, roles) => {
    mount(path, [...roles]);
    await waitFor(() => expect(window.location.pathname).toBe("/forbidden"));
    expect(auditService.getGeneralHistory).not.toHaveBeenCalled();
    expect(auditService.getFinancialHistory).not.toHaveBeenCalled();
    expect(auditService.getAuthorizationHistory).not.toHaveBeenCalled();
  });
  it.each([generalPath, financialPath])(
    "redirects anonymous access to %s",
    async (path) => {
      mount(path, null);
      await waitFor(() => expect(window.location.pathname).toBe("/login"));
      expect(auditService.getGeneralHistory).not.toHaveBeenCalled();
      expect(auditService.getFinancialHistory).not.toHaveBeenCalled();
    },
  );
  it.each(["en", "my"] as const)(
    "connects both administration module links in %s",
    async (language) => {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
      const l = auditLabels[language];
      const t = translations[language];
      const { user } = mount("/administration");
      const main = screen.getByRole("main");
      const modules = await within(main).findByRole("region", {
        name: t.administration.systemModules,
      });
      expect(
        within(modules).getByRole("link", { name: t.administration.auditLogs }),
      ).toHaveAttribute("href", generalPath);
      expect(
        within(modules).getByRole("link", {
          name: t.administration.financialAudit,
        }),
      ).toHaveAttribute("href", financialPath);
      await user.click(
        within(main).getByRole("link", {
          name: `${l.general} ${l.generalDescription}`,
        }),
      );
      expect(
        await screen.findByRole("heading", { name: l.general }),
      ).toBeInTheDocument();
      await user.click(screen.getByRole("link", { name: l.backGeneral }));
      const nextModules = await screen.findByRole("region", {
        name: t.administration.systemModules,
      });
      await user.click(
        within(nextModules).getByRole("link", {
          name: t.administration.financialAudit,
        }),
      );
      expect(
        await screen.findByRole("heading", { name: l.financial }),
      ).toBeInTheDocument();
      expect(window.location.pathname).toBe(financialPath);
    },
  );
  it.each([
    [admin, "en"],
    [admin, "my"],
    [pastor, "en"],
    [pastor, "my"],
  ] as const)(
    "connects finance navigation for %s in %s",
    async (role, language) => {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
      const l = auditLabels[language];
      const { user } = mount("/finance", [role]);
      const link = await screen.findByRole("link", { name: l.financial });
      expect(link).toHaveAttribute("href", financialPath);
      await user.click(link);
      expect(
        await screen.findByRole("heading", { name: l.financial }),
      ).toBeInTheDocument();
      await user.click(screen.getByRole("link", { name: l.backFinancial }));
      expect(
        await screen.findByRole("link", { name: l.financial }),
      ).toBeInTheDocument();
      expect(window.location.pathname).toBe("/finance");
      expect(auditService.getGeneralHistory).not.toHaveBeenCalled();
    },
  );
  it("preserves the legacy audit anchor and session-binds its requests", async () => {
    const { user } = mount("/administration#audit-logs");
    const section = await screen.findByRole("region", {
      name: translations.en.administration.auditLogs,
    });
    expect(document.getElementById("audit-logs")).not.toBeNull();
    expect(
      await within(section).findByText(metadata.actor_id!),
    ).toBeInTheDocument();
    expect(auditService.getGeneralHistory).toHaveBeenCalledWith(
      { page: 1, page_size: 20 },
      getAuthSessionVersion(),
      expect.any(AbortSignal),
    );
    const anchor = document.getElementById("audit-logs")!;
    await user.click(
      within(anchor).getByRole("link", { name: auditLabels.en.general }),
    );
    expect(
      await screen.findByRole("heading", { name: auditLabels.en.general }),
    ).toBeInTheDocument();
  });
  it("hides cached overview audit metadata after a permission failure", async () => {
    mount("/administration");
    expect(await screen.findByText(metadata.actor_id!)).toBeInTheDocument();
    vi.mocked(auditService.getGeneralHistory).mockRejectedValue({
      isAxiosError: true,
      response: { status: 403 },
    });
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["administration"] });
    });
    const section = screen.getByRole("region", {
      name: translations.en.administration.auditLogs,
    });
    const failedQuery = queryClient.getQueryState([
      "administration",
      "audit-navigation-user",
      getAuthSessionVersion(),
      admin,
      "audit",
      1,
      20,
    ]);

    expect(failedQuery?.status).toBe("error");
    expect(failedQuery?.error).toMatchObject({
      response: { status: 403 },
    });

    expect(await within(section).findByRole("alert")).toHaveTextContent(
      translations.en.dashboard.loadError,
    );
    expect(
      within(section).queryByText(metadata.actor_id!),
    ).not.toBeInTheDocument();
  });
  it("does not reuse an earlier account's metadata in the administration overview", async () => {
    const view = mount("/administration");
    expect(await screen.findByText(metadata.actor_id!)).toBeInTheDocument();
    vi.mocked(auditService.getGeneralHistory).mockResolvedValue(response([]));
    view.rerender(tree([admin], "different-audit-user"));
    expect(
      await screen.findByText(translations.en.administration.noAuditLogs),
    ).toBeInTheDocument();
    expect(screen.queryByText(metadata.actor_id!)).not.toBeInTheDocument();
    await waitFor(() =>
      expect(
        queryClient.getQueryCache().findAll({
          queryKey: [
            "administration",
            "audit-navigation-user",
            getAuthSessionVersion(),
            admin,
            "audit",
          ],
        }),
      ).toHaveLength(0),
    );
  });
});

describe("Authenticated financial audit language preferences", () => {
  it.each([admin, pastor])(
    "persists Burmese financial audit language for %s",
    async (role) => {
      let preference: "en" | "my" = "en";

      const sessionVersion = getAuthSessionVersion();
      const accountId = `audit-language-${role}`;

      vi.spyOn(settingsService, "getPreferences").mockImplementation(
        async () => ({
          preferred_language: preference,
        }),
      );

      vi.spyOn(settingsService, "updateLanguage").mockImplementation(
        async (language) => {
          preference = language;
          return { preferred_language: preference };
        },
      );

      function authenticatedTree() {
        return (
          <AuthContext.Provider
            value={{
              user: {
                id: accountId,
                email: "reviewer@example.com",
                roles: [role],
              },
              isAuthenticated: true,
              isLoading: false,
              login: vi.fn(),
              logout: vi.fn(),
            }}
          >
            <QueryClientProvider client={queryClient}>
              <LanguageProvider
                accountId={accountId}
                sessionVersion={sessionVersion}
              >
                <AppRouter />
              </LanguageProvider>
            </QueryClientProvider>
          </AuthContext.Provider>
        );
      }

      window.history.replaceState({}, "", financialPath);

      const view = render(authenticatedTree());
      const user = userEvent.setup();

      const selector = screen.getByRole("combobox", {
        name: translations.en.common.language,
      });

      await waitFor(() => {
        expect(selector).toBeEnabled();
      });

      await user.click(
        await screen.findByRole("button", {
          name: auditLabels.en.details,
        }),
      );

      await user.selectOptions(selector, "my");

      const my = auditLabels.my;

      expect(
        await screen.findByRole("heading", {
          name: my.financial,
        }),
      ).toBeInTheDocument();

      expect(settingsService.updateLanguage).toHaveBeenCalledWith(
        "my",
        sessionVersion,
        expect.any(AbortSignal),
      );

      expect(
        screen.getByRole("combobox", {
          name: translations.my.common.language,
        }),
      ).toHaveValue("my");

      expect(screen.getByLabelText(my.entity_type)).toBeInTheDocument();

      expect(
        screen.getByRole("region", {
          name: my.snapshot,
        }),
      ).toBeInTheDocument();

      await user.click(
        screen.getByRole("button", {
          name: my.showDecisions,
        }),
      );

      expect(await screen.findByText(my.noDecisions)).toBeInTheDocument();

      expect(document.documentElement.lang).toBe("my");

      view.unmount();

      render(authenticatedTree());

      expect(
        await screen.findByRole("heading", {
          name: my.financial,
        }),
      ).toBeInTheDocument();

      expect(
        screen.getByRole("combobox", {
          name: translations.my.common.language,
        }),
      ).toHaveValue("my");

      expect(settingsService.getPreferences).toHaveBeenCalledWith(
        sessionVersion,
        expect.any(AbortSignal),
      );

      expect(window.location.pathname).toBe(financialPath);
    },
  );
});
