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
import { ROLE_ACCESS } from "@/permissions/roleAccess";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { settingsService } from "@/features/settings/services/settingsService";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";
import { ReportsDashboardPage } from "@/features/reports/pages/ReportsDashboardPage";
import {
  reportLabels,
  reportErrorMessage,
  formatReportNumber,
  formatReportRate,
  formatReportDate,
} from "@/features/reports/i18n/reportLabels";
import type {
  MemberSummary,
  AttendanceSummary,
} from "@/features/reports/types/report.types";

const mocks = vi.hoisted(() => ({
  members: vi.fn(),
  attendance: vi.fn(),
  exportMembers: vi.fn(),
  exportAttendance: vi.fn(),
  memberRefetch: vi.fn(),
  attendanceRefetch: vi.fn(),
}));
vi.mock("@/features/reports/hooks/useReports", () => ({
  useMemberSummary: mocks.members,
  useAttendanceSummary: mocks.attendance,
}));
vi.mock("@/features/reports/services/reportService", () => ({
  reportService: {
    exportMembers: mocks.exportMembers,
    exportAttendance: mocks.exportAttendance,
  },
}));
const en = reportLabels.en;
const my = reportLabels.my;
const members: MemberSummary = {
  total: 1234,
  active: 1200,
  inactive: 34,
  by_zone: [
    {
      zone_id: "zone-1",
      zone: "မြောက်ပိုင်းဇုန်",
      total: 1234,
      active: 1200,
      inactive: 34,
    },
  ],
};
const attendance: AttendanceSummary = {
  start_date: "2026-11-01",
  end_date: "2026-11-30",
  session_count: 8,
  present_count: 857,
  absent_count: 143,
  visitor_count: 23,
  recorded_members: 1000,
  attendance_rate: 85.7,
};
const query = <T,>(data: T, refetch = vi.fn()) => ({
  data,
  isLoading: false,
  isFetching: false,
  isError: false,
  error: null,
  refetch,
});
const backendError = (message: string, status = 400) => ({
  isAxiosError: true,
  response: { status, data: { detail: message } },
});
const blob = new Blob(["\ufeffMember ID,Full Name\r\n1,မောင်မောင်\r\n"], {
  type: "text/csv;charset=utf-8",
});
function mount(role = "PASTOR") {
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
          id: "report-reviewer",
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
        accountId="report-reviewer"
        sessionVersion={getAuthSessionVersion()}
      >
        <LanguageSelector />
        <MemoryRouter initialEntries={["/reports"]}>
          <Routes>
            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.reports} />}
            >
              <Route path="/reports" element={<ReportsDashboardPage />} />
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
function setDate(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function mockDownload() {
  // Keep the Blob, name and link contract intact; avoid actual browser navigation.
  const create = vi.fn(() => "blob:reports-test");
  const revoke = vi.fn();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = create;
      static revokeObjectURL = revoke;
    },
  );
  const filenames: string[] = [];
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(function (this: HTMLAnchorElement) {
      filenames.push(this.download);
    });
  return { create, click, filenames };
}
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  mocks.members.mockReturnValue(query(members, mocks.memberRefetch));
  mocks.attendance.mockReturnValue(query(attendance, mocks.attendanceRefetch));
  mocks.exportMembers.mockResolvedValue(blob);
  mocks.exportAttendance.mockResolvedValue(blob);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

describe("Bilingual operational reports", () => {
  it.each(["PASTOR", "ZONE_LEADER"])(
    "translates summaries for %s without changing zone names or totals",
    async (role) => {
      const user = userEvent.setup();
      mount(role);
      expect(
        screen.getByRole("heading", { name: en.heading }),
      ).toBeInTheDocument();
      expect(screen.getByText("85.7%")).toBeInTheDocument();
      await switchLanguage(user, "my");
      expect(
        screen.getByRole("heading", { name: my.heading }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: my.membership }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: my.attendance }),
      ).toBeInTheDocument();
      const row = screen.getByRole("row", { name: /မြောက်ပိုင်းဇုန်/ });
      expect(
        within(row).getByRole("cell", {
          name: formatReportNumber(1234, "my-MM"),
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(formatReportRate(85.7, "my-MM")),
      ).toBeInTheDocument();
      expect(
        screen.getByText(my.recordedMembersDescription),
      ).toBeInTheDocument();
      expect(
        screen.getByText(formatReportDate("2026-11-30", "my-MM")),
      ).toBeInTheDocument();
      expect(mocks.attendance).toHaveBeenLastCalledWith({});
    },
  );
  it("denies Administrator-only access without requesting report data", async () => {
    mount("ADMINISTRATOR");
    expect(await screen.findByText("Forbidden test route")).toBeInTheDocument();
    expect(mocks.members).not.toHaveBeenCalled();
    expect(mocks.attendance).not.toHaveBeenCalled();
    expect(mocks.exportMembers).not.toHaveBeenCalled();
  });
  it("preserves draft dates across language changes without applying them", async () => {
    const user = userEvent.setup();
    mount();
    setDate(en.startDate, "2026-11-01");
    setDate(en.endDate, "2026-11-30");
    await switchLanguage(user, "my");
    expect(screen.getByLabelText(my.startDate)).toHaveValue("2026-11-01");
    expect(screen.getByLabelText(my.endDate)).toHaveValue("2026-11-30");
    expect(mocks.attendance).toHaveBeenLastCalledWith({});
    await user.click(screen.getByRole("button", { name: my.applyDates }));
    expect(mocks.attendance).toHaveBeenLastCalledWith({
      start_date: "2026-11-01",
      end_date: "2026-11-30",
    });
    await switchLanguage(user, "en");
    expect(mocks.attendance).toHaveBeenLastCalledWith({
      start_date: "2026-11-01",
      end_date: "2026-11-30",
    });
  });
  it("retranslates an invalid date range without enabling apply or export", async () => {
    const user = userEvent.setup();
    mount();
    setDate(en.startDate, "2026-11-30");
    setDate(en.endDate, "2026-11-01");
    expect(screen.getByRole("alert")).toHaveTextContent(en.invalidRange);
    await switchLanguage(user, "my");
    expect(screen.getByRole("alert")).toHaveTextContent(my.invalidRange);
    expect(screen.getByRole("button", { name: my.applyDates })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: my.exportAttendance }),
    ).toBeDisabled();
    expect(mocks.attendance).toHaveBeenLastCalledWith({});
  });
  it("clears applied and draft dates using the Burmese controls", async () => {
    const user = userEvent.setup();
    mount();
    setDate(en.startDate, "2026-11-01");
    await user.click(screen.getByRole("button", { name: en.applyDates }));
    await switchLanguage(user, "my");
    await user.click(screen.getByRole("button", { name: my.clearDates }));
    expect(screen.getByLabelText(my.startDate)).toHaveValue("");
    expect(screen.getByLabelText(my.endDate)).toHaveValue("");
    expect(mocks.attendance).toHaveBeenLastCalledWith({});
  });
  it("exports the original member CSV Blob and filename from Burmese", async () => {
    const user = userEvent.setup();
    const download = mockDownload();
    mount();
    await switchLanguage(user, "my");
    await user.click(screen.getByRole("button", { name: my.exportMembers }));
    await waitFor(() => expect(download.click).toHaveBeenCalledOnce());
    expect(mocks.exportMembers).toHaveBeenCalledWith();
    expect(download.create).toHaveBeenCalledWith(blob);
    expect(download.filenames).toEqual(["tcc-member-report.csv"]);
  });
  it("exports applied ISO dates and original filenames, not draft dates", async () => {
    const user = userEvent.setup();
    const download = mockDownload();
    mount("ZONE_LEADER");
    setDate(en.startDate, "2026-11-01");
    setDate(en.endDate, "2026-11-30");
    await user.click(screen.getByRole("button", { name: en.applyDates }));
    setDate(en.startDate, "2026-11-05");
    await switchLanguage(user, "my");
    await user.click(screen.getByRole("button", { name: my.exportAttendance }));
    await waitFor(() => expect(download.click).toHaveBeenCalledOnce());
    expect(mocks.exportAttendance).toHaveBeenCalledWith({
      start_date: "2026-11-01",
      end_date: "2026-11-30",
    });
    expect(download.create).toHaveBeenCalledWith(blob);
    expect(download.filenames).toEqual([
      "tcc-attendance-report-2026-11-01-2026-11-30.csv",
    ]);
  });
  it("retranslates a saved export error without retrying or leaking details", async () => {
    const user = userEvent.setup();
    mocks.exportMembers.mockRejectedValue(
      backendError("private member information"),
    );
    mount();
    await user.click(screen.getByRole("button", { name: en.exportMembers }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      en.exportMembersError,
    );
    await switchLanguage(user, "my");
    expect(screen.getByRole("alert")).toHaveTextContent(my.exportMembersError);
    expect(
      screen.queryByText("private member information"),
    ).not.toBeInTheDocument();
    expect(mocks.exportMembers).toHaveBeenCalledOnce();
  });
  it("uses the current language when an in-flight export fails after switching", async () => {
    const user = userEvent.setup();
    let rejectExport: (reason: unknown) => void = () => undefined;
    mocks.exportAttendance.mockReturnValue(
      new Promise<Blob>((_, reject) => {
        rejectExport = reject;
      }),
    );
    mount();
    await user.click(screen.getByRole("button", { name: en.exportAttendance }));
    await switchLanguage(user, "my");
    expect(
      screen.getByRole("button", { name: my.exportAttendance }),
    ).toBeDisabled();
    rejectExport(new Error("export failure"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      my.exportAttendanceError,
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: my.exportAttendance }),
      ).toBeEnabled(),
    );
  });
  it("localizes query failures, hides stale summaries and disables exports", async () => {
    const user = userEvent.setup();
    mocks.members.mockReturnValue({
      ...query(members, mocks.memberRefetch),
      isError: true,
      error: backendError("private member information", 403),
    });
    mocks.attendance.mockReturnValue({
      ...query(attendance, mocks.attendanceRefetch),
      isError: true,
      error: backendError(en.serverRange),
    });
    mount();
    await switchLanguage(user, "my");
    expect(screen.getByText(my.accessDenied)).toBeInTheDocument();
    expect(screen.getByText(my.serverRange)).toBeInTheDocument();
    expect(screen.queryByText(members.by_zone[0].zone)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: my.exportMembers }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: my.exportAttendance }),
    ).toBeDisabled();
    const retries = screen.getAllByRole("button", { name: my.retry });
    expect(retries).toHaveLength(2);
    await user.click(retries[0]);
    await user.click(retries[1]);
    expect(mocks.memberRefetch).toHaveBeenCalledOnce();
    expect(mocks.attendanceRefetch).toHaveBeenCalledOnce();
  });
  it("localizes loading and unavailable summaries", async () => {
    const user = userEvent.setup();
    mocks.members.mockReturnValue({ ...query(undefined), isLoading: true });
    mocks.attendance.mockReturnValue({ ...query(undefined), isLoading: true });
    mount();
    await switchLanguage(user, "my");
    expect(screen.getByText(my.loadingMembers)).toBeInTheDocument();
    expect(screen.getByText(my.loadingAttendance)).toBeInTheDocument();
    mocks.members.mockReturnValue(query(undefined));
    mocks.attendance.mockReturnValue(query(undefined));
    await switchLanguage(user, "en");
    expect(screen.getByText(en.noMembership)).toBeInTheDocument();
    expect(screen.getByText(en.noAttendance)).toBeInTheDocument();
  });
  it("localizes empty zone data and open-ended reporting periods", async () => {
    const user = userEvent.setup();
    mocks.members.mockReturnValue(
      query({
        total: 0,
        active: 0,
        inactive: 0,
        by_zone: [],
      } satisfies MemberSummary),
    );
    mocks.attendance.mockReturnValue(
      query({
        ...attendance,
        start_date: null,
        end_date: null,
        attendance_rate: 0,
      } satisfies AttendanceSummary),
    );
    mount();
    await switchLanguage(user, "my");
    expect(screen.getByText(my.noZones)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(my.allDates))).toBeInTheDocument();
    expect(screen.getByText(my.untilPresent)).toBeInTheDocument();
    expect(screen.getByText(formatReportRate(0, "my-MM"))).toBeInTheDocument();
  });
  it("keeps resource keys, percentage precision, date-only semantics and safe error fallbacks", () => {
    expect(Object.keys(my).sort()).toEqual(Object.keys(en).sort());
    expect(formatReportNumber(1234, "en")).toBe("1,234");
    expect(formatReportRate(85.7, "en")).toBe("85.7%");
    expect(formatReportRate(100, "en")).toBe("100.0%");
    expect(formatReportDate("2026-02-30", "my-MM")).toBe("2026-02-30");
    expect(formatReportDate("2026-11-01", "en")).toBe(
      new Intl.DateTimeFormat("en", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date("2026-11-01T00:00:00Z")),
    );
    expect(
      reportErrorMessage(
        backendError("private details"),
        my.loadMembersError,
        "my",
      ),
    ).toBe(my.loadMembersError);
    expect(
      reportErrorMessage(
        backendError("private details", 401),
        my.loadMembersError,
        "my",
      ),
    ).toBe(my.authRequired);
    expect(
      reportErrorMessage({ isAxiosError: true }, my.loadMembersError, "my"),
    ).toBe(my.networkError);
  });
});
