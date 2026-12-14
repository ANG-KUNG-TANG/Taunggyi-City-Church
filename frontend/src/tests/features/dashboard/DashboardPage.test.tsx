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
import { getAuthSessionVersion } from "@/auth/tokenStore";
import type { AuthUser } from "@/auth/auth.types";

import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY } from "@/i18n/config";
import { my } from "@/i18n/locales/my";
import { workspaceLabels } from "@/i18n/workspaceLabels";

import { DashboardPage } from "@/features/dashboard/pages/DashboardPage";

import {
  formatDashboardAmount,
  formatDashboardPercentage,
} from "@/features/dashboard/utils/dashboardFormatting";

import { reportService } from "@/features/reports/services/reportService";
import { financeService } from "@/features/finance/services/financeService";
import { activityService } from "@/features/activities/services/activityService";
import { announcementService } from "@/features/announcements/services/announcementService";
import { administrationService } from "@/features/administration/services/administrationService";

/* -------------------------------------------------------------------------- */
/* Test helpers                                                               */
/* -------------------------------------------------------------------------- */

function mount(roles: string[]) {
  const account: AuthUser = {
    id: "dashboard-test-user",
    email: "staff@example.com",
    roles,
  };

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <AuthContext.Provider
      value={{
        user: account,
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <MemoryRouter>
            <DashboardPage />
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>
    </AuthContext.Provider>,
  );
}

function quickAccess() {
  return within(
    screen.getByRole("region", {
      name: "Quick Access",
    }),
  );
}

function attendanceOverview() {
  return within(
    screen.getByRole("region", {
      name: "Attendance Overview",
    }),
  );
}

/* -------------------------------------------------------------------------- */
/* Mock API responses                                                         */
/* -------------------------------------------------------------------------- */

beforeEach(() => {
  localStorage.clear();

  /* Member summary */

  vi.spyOn(reportService, "getMemberSummary").mockResolvedValue({
    total: 12,
    active: 10,
    inactive: 2,

    by_zone: [
      {
        zone_id: "zone-1",
        zone: "North Zone",
        total: 12,
        active: 10,
        inactive: 2,
      },
    ],
  });

  /* Attendance summary */

  vi.spyOn(reportService, "getAttendanceSummary").mockResolvedValue({
    start_date: null,
    end_date: null,
    session_count: 4,
    present_count: 30,
    absent_count: 10,
    visitor_count: 5,
    recorded_members: 40,
    attendance_rate: 75,
  });

  /* Activities */

  vi.spyOn(activityService, "getManagementActivities").mockResolvedValue([]);

  /* Announcements */

  vi.spyOn(announcementService, "getManagementAnnouncements").mockResolvedValue(
    {
      count: 25,
      next: null,
      previous: null,
      results: [],
    },
  );

  /* Confirmed financial summary */

  vi.spyOn(financeService, "getFinancialSummary").mockResolvedValue({
    start_date: null,
    end_date: null,

    confirmed: {
      donations: {
        MMK: "150000.00",
        USD: "100.50",
      },

      fund_income: {},
      fund_expenses: {},
    },
  });

  /* Pending financial authorisations */

  vi.spyOn(financeService, "getPendingAuthorisationsReport").mockResolvedValue({
    start_date: null,
    end_date: null,

    pending: {
      donations: [],
      fund_transactions: [],
      adjustments: [],
    },
  });

  /* Administrator system summary */

  vi.spyOn(administrationService, "getSummary").mockResolvedValue({
    staff: {
      total: 8,
      active: 7,
      inactive: 1,
    },

    roles: [
      ROLE_CODES.ZONE_LEADER,
      ROLE_CODES.PASTOR,
      ROLE_CODES.ADMINISTRATOR,
    ],

    audit_events: 25,

    system: {
      application: "Taunggyi City Church",
      api_version: "v1",
      timezone: "UTC",
      server_time: "2026-12-07T05:00:00Z",
      database_engine: "postgresql",
    },
  });

  /* General audit logs */

  vi.spyOn(administrationService, "getAuditLogs").mockResolvedValue({
    count: 1,
    next: null,
    previous: null,

    results: [
      {
        id: "audit-1",
        actor_id: "staff-1",
        entity_type: "Donation",
        entity_id: "donation-1",
        action: "AUTHORISE",
        occurred_at: "2026-12-07T05:00:00Z",
      },
    ],
  });
});

/* -------------------------------------------------------------------------- */
/* Test cleanup                                                               */
/* -------------------------------------------------------------------------- */

afterEach(() => {
  cleanup();

  vi.restoreAllMocks();

  localStorage.clear();

  document.documentElement.lang = "en";
});

/* -------------------------------------------------------------------------- */
/* Role-based Dashboard tests                                                 */
/* -------------------------------------------------------------------------- */

describe("Role-based Dashboard", () => {
  it.each([
    [ROLE_CODES.PASTOR, workspaceLabels.en.pulsePastor],
    [ROLE_CODES.ADMINISTRATOR, workspaceLabels.en.pulseAdministrator],
    [ROLE_CODES.ZONE_LEADER, workspaceLabels.en.pulseZoneLeader],
  ] as const)("shows the Church Pulse identity for %s", (role, title) => {
    mount([role]);
    expect(
      screen.getByRole("heading", { name: workspaceLabels.en.pulse }),
    ).toBeInTheDocument();
    expect(screen.getByText(title)).toBeInTheDocument();
  });

  it("uses a shared title for multiple roles", () => {
    mount([ROLE_CODES.PASTOR, ROLE_CODES.ADMINISTRATOR]);
    expect(
      screen.getByText(workspaceLabels.en.pulseMultipleRoles),
    ).toBeInTheDocument();
  });
  /* ------------------------------------------------------------------------ */
  /* Zone Leader                                                              */
  /* ------------------------------------------------------------------------ */

  it("loads scoped operational data for Zone Leaders", async () => {
    mount([ROLE_CODES.ZONE_LEADER]);

    expect(await screen.findByText("North Zone")).toBeInTheDocument();

    expect(await attendanceOverview().findAllByText("75%")).toHaveLength(2);

    expect(reportService.getMemberSummary).toHaveBeenCalledTimes(1);

    expect(reportService.getAttendanceSummary).toHaveBeenCalledTimes(1);

    expect(financeService.getFinancialSummary).not.toHaveBeenCalled();

    expect(
      financeService.getPendingAuthorisationsReport,
    ).not.toHaveBeenCalled();

    expect(activityService.getManagementActivities).not.toHaveBeenCalled();

    expect(
      announcementService.getManagementAnnouncements,
    ).not.toHaveBeenCalled();

    expect(administrationService.getSummary).not.toHaveBeenCalled();

    expect(administrationService.getAuditLogs).not.toHaveBeenCalled();

    expect(
      screen.queryByRole("region", {
        name: "Confirmed Financial Summary",
      }),
    ).not.toBeInTheDocument();

    expect(
      quickAccess().queryByRole("link", {
        name: "Finance",
      }),
    ).not.toBeInTheDocument();

    expect(
      quickAccess().queryByRole("link", {
        name: "Administration",
      }),
    ).not.toBeInTheDocument();
  });

  /* ------------------------------------------------------------------------ */
  /* Pastor                                                                   */
  /* ------------------------------------------------------------------------ */

  it("loads operational and financial data for Pastors", async () => {
    mount([ROLE_CODES.PASTOR]);

    expect(await screen.findByText("North Zone")).toBeInTheDocument();

    expect(await screen.findByText("150,000.00")).toBeInTheDocument();

    expect(reportService.getMemberSummary).toHaveBeenCalled();

    expect(reportService.getAttendanceSummary).toHaveBeenCalled();

    expect(financeService.getFinancialSummary).toHaveBeenCalled();

    expect(activityService.getManagementActivities).toHaveBeenCalled();

    expect(announcementService.getManagementAnnouncements).toHaveBeenCalled();

    expect(administrationService.getSummary).not.toHaveBeenCalled();

    expect(administrationService.getAuditLogs).not.toHaveBeenCalled();

    expect(
      quickAccess().getByRole("link", {
        name: "Zones",
      }),
    ).toBeInTheDocument();

    expect(
      quickAccess().queryByRole("link", {
        name: "Administration",
      }),
    ).not.toBeInTheDocument();
  });

  /* ------------------------------------------------------------------------ */
  /* Administrator                                                            */
  /* ------------------------------------------------------------------------ */

  it("does not request private operational reports for Administrators", async () => {
    mount([ROLE_CODES.ADMINISTRATOR]);

    expect(await screen.findByText("150,000.00")).toBeInTheDocument();

    expect(reportService.getMemberSummary).not.toHaveBeenCalled();

    expect(reportService.getAttendanceSummary).not.toHaveBeenCalled();

    expect(
      screen.queryByRole("region", {
        name: "Member Overview",
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("region", {
        name: "Attendance Overview",
      }),
    ).not.toBeInTheDocument();

    expect(
      quickAccess().getByRole("link", {
        name: "Administration",
      }),
    ).toBeInTheDocument();

    expect(
      quickAccess().queryByRole("link", {
        name: "Members",
      }),
    ).not.toBeInTheDocument();

    expect(
      quickAccess().queryByRole("link", {
        name: "Attendance",
      }),
    ).not.toBeInTheDocument();

    const modules = screen.getByRole("region", {
      name: "System Modules",
    });

    expect(within(modules).getByText("Members")).toBeInTheDocument();

    expect(
      within(modules).queryByRole("link", {
        name: "Members",
      }),
    ).not.toBeInTheDocument();
  });

  /* ------------------------------------------------------------------------ */
  /* Deny by default                                                          */
  /* ------------------------------------------------------------------------ */

  it("does not load protected data for an unknown role", () => {
    mount(["UNKNOWN_ROLE"]);

    expect(reportService.getMemberSummary).not.toHaveBeenCalled();

    expect(reportService.getAttendanceSummary).not.toHaveBeenCalled();

    expect(financeService.getFinancialSummary).not.toHaveBeenCalled();

    expect(activityService.getManagementActivities).not.toHaveBeenCalled();

    expect(
      announcementService.getManagementAnnouncements,
    ).not.toHaveBeenCalled();

    expect(administrationService.getSummary).not.toHaveBeenCalled();

    expect(administrationService.getAuditLogs).not.toHaveBeenCalled();

    expect(
      screen.queryByRole("heading", {
        name: workspaceLabels.en.pulse,
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("heading", {
        name: "Administrator Dashboard",
      }),
    ).not.toBeInTheDocument();
  });

  /* ------------------------------------------------------------------------ */
  /* Multiple roles                                                           */
  /* ------------------------------------------------------------------------ */

  it("preserves existing permissions for multiple roles", async () => {
    mount([ROLE_CODES.PASTOR, ROLE_CODES.ADMINISTRATOR]);

    expect(await screen.findByText("North Zone")).toBeInTheDocument();

    expect(await screen.findByText("100.50")).toBeInTheDocument();

    expect(
      quickAccess().getByRole("link", {
        name: "Administration",
      }),
    ).toBeInTheDocument();

    expect(
      quickAccess().getByRole("link", {
        name: "Members",
      }),
    ).toBeInTheDocument();

    expect(
      quickAccess().getByRole("link", {
        name: "Attendance",
      }),
    ).toBeInTheDocument();

    expect(reportService.getMemberSummary).toHaveBeenCalled();

    expect(administrationService.getSummary).toHaveBeenCalled();
  });

  /* ------------------------------------------------------------------------ */
  /* Announcements                                                            */
  /* ------------------------------------------------------------------------ */

  it("uses the paginated announcement total", async () => {
    mount([ROLE_CODES.ADMINISTRATOR]);

    const section = screen.getByRole("region", {
      name: "Announcements",
    });

    expect(await within(section).findByText("25")).toBeInTheDocument();
  });

  /* ------------------------------------------------------------------------ */
  /* Financial currency separation                                            */
  /* ------------------------------------------------------------------------ */

  it("keeps different financial currencies separate", async () => {
    mount([ROLE_CODES.ADMINISTRATOR]);

    const section = screen.getByRole("region", {
      name: "Confirmed Financial Summary",
    });

    expect(await within(section).findByText("MMK")).toBeInTheDocument();

    expect(within(section).getByText("USD")).toBeInTheDocument();

    expect(within(section).getByText("150,000.00")).toBeInTheDocument();

    expect(within(section).getByText("100.50")).toBeInTheDocument();
  });

  /* ------------------------------------------------------------------------ */
  /* API error isolation and retry                                            */
  /* ------------------------------------------------------------------------ */

  it("isolates a failed request and supports retry", async () => {
    vi.mocked(reportService.getMemberSummary).mockRejectedValueOnce(
      new Error("Request failed"),
    );

    mount([ROLE_CODES.ZONE_LEADER]);

    const section = screen.getByRole("region", {
      name: "Member Overview",
    });

    expect(await within(section).findByRole("alert")).toBeInTheDocument();

    expect(await attendanceOverview().findAllByText("75%")).toHaveLength(2);

    const user = userEvent.setup();

    await user.click(
      within(section).getByRole("button", {
        name: "Try again",
      }),
    );

    expect(await within(section).findByText("North Zone")).toBeInTheDocument();

    expect(reportService.getMemberSummary).toHaveBeenCalledTimes(2);
  });

  /* ------------------------------------------------------------------------ */
  /* Empty attendance data                                                    */
  /* ------------------------------------------------------------------------ */

  it("handles attendance with no recorded members", async () => {
    vi.mocked(reportService.getAttendanceSummary).mockResolvedValue({
      start_date: null,
      end_date: null,
      session_count: 0,
      present_count: 0,
      absent_count: 0,
      visitor_count: 0,
      recorded_members: 0,
      attendance_rate: 0,
    });

    mount([ROLE_CODES.ZONE_LEADER]);

    expect(
      await attendanceOverview().findByText(
        "No member attendance has been recorded.",
      ),
    ).toBeInTheDocument();

    const section = screen.getByRole("region", {
      name: "Attendance Overview",
    });

    expect(within(section).getByText("—")).toBeInTheDocument();

    expect(section.querySelector("svg")).toBeNull();
  });

  /* ------------------------------------------------------------------------ */
  /* Burmese localization                                                     */
  /* ------------------------------------------------------------------------ */

  it("renders Burmese application labels", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "my");

    mount([ROLE_CODES.ZONE_LEADER]);

    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: workspaceLabels.my.pulse,
        }),
      ).toBeInTheDocument();
    });

    expect(await screen.findByText("North Zone")).toBeInTheDocument();

    expect(
      screen.getByRole("region", {
        name: my.dashboard.memberOverview,
      }),
    ).toBeInTheDocument();
  });

  /* ------------------------------------------------------------------------ */
  /* Administrator system information                                         */
  /* ------------------------------------------------------------------------ */

  it("displays system administration information", async () => {
    mount([ROLE_CODES.ADMINISTRATOR]);

    expect(
      screen.getByRole("heading", {
        name: workspaceLabels.en.pulse,
      }),
    ).toBeInTheDocument();

    const information = await screen.findByRole("region", {
      name: "System Information",
    });

    expect(within(information).getByText("postgresql")).toBeInTheDocument();

    expect(within(information).getByText("v1")).toBeInTheDocument();

    expect(within(information).getByText("UTC")).toBeInTheDocument();

    expect(administrationService.getSummary).toHaveBeenCalledTimes(1);
  });

  /* ------------------------------------------------------------------------ */
  /* General audit logs                                                       */
  /* ------------------------------------------------------------------------ */

  it("displays recent audit events for Administrators", async () => {
    mount([ROLE_CODES.ADMINISTRATOR]);

    const audit = screen.getByRole("region", {
      name: "Recent Audit Logs",
    });

    expect(await within(audit).findByText("Donation")).toBeInTheDocument();

    expect(within(audit).getByText("Authorise")).toBeInTheDocument();

    expect(within(audit).getByText("staff-1")).toBeInTheDocument();

    expect(administrationService.getAuditLogs).toHaveBeenCalledWith(
      1,
      5,
      getAuthSessionVersion(),
      expect.any(AbortSignal),
    );
    expect(
      screen.getByRole("link", { name: "General Audit Logs" }),
    ).toHaveAttribute("href", "/administration/audit-logs");
  });

  /* ------------------------------------------------------------------------ */
  /* Administrator API restrictions                                           */
  /* ------------------------------------------------------------------------ */

  it.each([ROLE_CODES.ZONE_LEADER, ROLE_CODES.PASTOR])(
    "does not request administration data for %s",
    async (role) => {
      mount([role]);

      expect(await screen.findByText("North Zone")).toBeInTheDocument();

      expect(administrationService.getSummary).not.toHaveBeenCalled();

      expect(administrationService.getAuditLogs).not.toHaveBeenCalled();

      expect(
        screen.queryByRole("region", {
          name: "System Administration Overview",
        }),
      ).not.toBeInTheDocument();

      expect(
        screen.queryByRole("region", {
          name: "Recent Audit Logs",
        }),
      ).not.toBeInTheDocument();

      expect(
        screen.queryByRole("region", {
          name: "System Information",
        }),
      ).not.toBeInTheDocument();
    },
  );
});

/* -------------------------------------------------------------------------- */
/* Dashboard number and currency formatting                                   */
/* -------------------------------------------------------------------------- */

describe("Dashboard formatting", () => {
  it("preserves large decimal financial amounts exactly", () => {
    expect(formatDashboardAmount("9007199254740993.01", "en")).toBe(
      "9,007,199,254,740,993.01",
    );
  });

  it("preserves fractional precision and negative amounts", () => {
    expect(formatDashboardAmount("-1234.0500", "en")).toBe("-1,234.0500");
  });

  it("formats attendance percentage correctly", () => {
    expect(formatDashboardPercentage(75, "en")).toBe("75%");
  });
});
