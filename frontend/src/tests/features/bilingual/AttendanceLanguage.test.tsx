import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext } from "@/auth/AuthContext";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { ProtectedRoute } from "@/app/ProtectedRoute";
import { ROLE_ACCESS } from "@/permissions/roleAccess";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { settingsService } from "@/features/settings/services/settingsService";
import { AttendanceManagementPage } from "@/features/attendance/pages/AttendanceManagementPage";
import { AttendanceSessionPanel } from "@/features/attendance/components/AttendanceSessionPanel";
import type { AttendanceSession } from "@/features/attendance/types/attendance.types";
import {
  attendanceLabels,
  attendanceErrorMessage,
  formatAttendanceDate,
  formatAttendanceTime,
  formatAttendanceMessage,
} from "@/features/attendance/i18n/attendanceLabels";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";

const mocks = vi.hoisted(() => ({
  sessions: vi.fn(),
  session: vi.fn(),
  report: vi.fn(),
  members: vi.fn(),
  records: vi.fn(),
  visitor: vi.fn(),
  zones: vi.fn(),
  activities: vi.fn(),
  create: vi.fn(),
  open: vi.fn(),
  close: vi.fn(),
  record: vi.fn(),
  saveVisitor: vi.fn(),
}));
function mutation(mutate: ReturnType<typeof vi.fn>) {
  return {
    mutate,
    isPending: false,
    isError: false,
    isSuccess: false,
    error: null,
    variables: undefined,
  };
}
vi.mock("@/features/attendance/hooks/useAttendance", () => ({
  useAttendanceSessions: mocks.sessions,
  useAttendanceSession: mocks.session,
  useAttendanceReport: mocks.report,
  useMemberAttendance: mocks.records,
  useVisitorCount: mocks.visitor,
  useCreateAttendanceSession: () => mutation(mocks.create),
  useOpenAttendanceSession: () => mutation(mocks.open),
  useCloseAttendanceSession: () => mutation(mocks.close),
  useRecordMemberAttendance: () => mutation(mocks.record),
  useRecordVisitorCount: () => mutation(mocks.saveVisitor),
}));
vi.mock("@/features/members/hooks/useMembers", () => ({
  useMembers: mocks.members,
}));
vi.mock("@/features/members/hooks/useZones", () => ({ useZones: mocks.zones }));
vi.mock("@/features/activities/hooks/useActivities", () => ({
  usePublicActivities: mocks.activities,
}));

const en = attendanceLabels.en;
const my = attendanceLabels.my;
const stamp = "2026-01-15T10:00:00Z";
const zoneName = "မြောက်ပိုင်းဇုန်";
const memberName = "မောင်မောင်";
const activityTitle = "Sunday worship";
const session: AttendanceSession = {
  id: "session-1",
  activity: "activity-1",
  date: "2026-01-15",
  start_time: "09:30:00",
  scope: "ZONE",
  zone: "zone-1",
  status: "OPEN",
  created_by: "pastor-1",
  updated_by: null,
  created_at: stamp,
  updated_at: stamp,
};
const second: AttendanceSession = {
  ...session,
  id: "session-2",
  date: "2026-01-16",
};
const draft: AttendanceSession = { ...session, id: "draft-1", status: "DRAFT" };
const closed: AttendanceSession = { ...session, status: "CLOSED" };
const member = {
  id: "member-1",
  full_name: memberName,
  phone: "09123456789",
  zone: "zone-1",
  zone_name: zoneName,
  is_active: true,
  created_at: stamp,
  updated_at: stamp,
};
const report = {
  session_id: session.id,
  date: session.date,
  start_time: session.start_time,
  scope: session.scope,
  zone: zoneName,
  status: "CLOSED",
  present_count: 12,
  absent_count: 3,
  visitor_count: 4,
};
const query = <T,>(data: T) => ({
  data,
  isLoading: false,
  isFetching: false,
  isError: false,
  isSuccess: true,
  error: null,
  refetch: vi.fn(),
});
const backendError = (message: string, status = 400) => ({
  isAxiosError: true,
  response: { status, data: { detail: message } },
});

function mount(children: ReactNode, role = "PASTOR") {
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
          id: "attendance-reviewer",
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
        accountId="attendance-reviewer"
        sessionVersion={getAuthSessionVersion()}
      >
        <LanguageSelector />
        <MemoryRouter initialEntries={["/attendance"]}>{children}</MemoryRouter>
      </LanguageProvider>
    </AuthContext.Provider>,
  );
}
function protectedPage() {
  return (
    <Routes>
      <Route element={<ProtectedRoute allowedRoles={ROLE_ACCESS.attendance} />}>
        <Route path="/attendance" element={<AttendanceManagementPage />} />
      </Route>
      <Route path="/forbidden" element={<p>Forbidden test route</p>} />
    </Routes>
  );
}
async function switchLanguage(
  user: ReturnType<typeof userEvent.setup>,
  language: "en" | "my",
) {
  const current = language === "my" ? "en" : "my";
  const selector = screen.getByRole("combobox", {
    name: translations[current].common.language,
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
const saveName = (count: number, language: "en" | "my") =>
  formatAttendanceMessage(
    attendanceLabels[language].saveAttendance,
    { count },
    language === "my" ? "my-MM" : "en",
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.sessions.mockReturnValue(query([session]));
  mocks.session.mockImplementation((id: string) =>
    query(id === second.id ? second : session),
  );
  mocks.report.mockReturnValue(query({ results: [report] }));
  mocks.members.mockReturnValue(
    query({ count: 1, next: null, previous: null, results: [member] }),
  );
  mocks.records.mockReturnValue(query([]));
  mocks.visitor.mockReturnValue(query({ count: 2 }));
  mocks.zones.mockReturnValue(
    query([
      { id: "zone-1", name: zoneName, is_active: true },
      { id: "zone-2", name: "Inactive Zone", is_active: false },
    ]),
  );
  mocks.activities.mockReturnValue(
    query([
      { id: "activity-1", title: activityTitle, status: "PUBLISHED" },
      { id: "activity-2", title: "Draft activity", status: "DRAFT" },
    ]),
  );
});
afterEach(() => {
  cleanup();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  vi.restoreAllMocks();
});

describe("Bilingual Attendance", () => {
  it("focuses the recording panel and restores focus to its session action on close", async () => {
    const user = userEvent.setup();
    mocks.sessions.mockReturnValue(query([session, second]));
    mount(<AttendanceManagementPage />);
    const trigger = screen.getAllByRole("button", {
      name: en.manageAttendance,
    })[0];
    await user.click(trigger);
    const panel = screen.getByRole("region", { name: en.manageSession });
    expect(panel).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).toHaveAttribute("aria-controls", panel.id);
    expect(
      screen.getByRole("heading", { name: en.visitorCount }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.closePanel }));
    expect(
      screen.queryByRole("region", { name: en.manageSession }),
    ).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
  it("allows Zone Leaders to create assigned-zone sessions without offering church-wide scope", async () => {
    const user = userEvent.setup();
    mount(protectedPage(), "ZONE_LEADER");
    expect(screen.getByLabelText(en.attendanceScope)).toHaveValue("ZONE");
    expect(
      screen.queryByRole("option", { name: en.churchWide }),
    ).not.toBeInTheDocument();
    await user.selectOptions(
      screen.getByLabelText(en.zone, { exact: true }),
      "zone-1",
    );
    await user.selectOptions(screen.getByLabelText(en.filterStatus), "OPEN");
    await user.click(screen.getByRole("button", { name: en.createSession }));
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ scope: "ZONE", zone_id: "zone-1" }),
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it("keeps optional activity lookup failure from blocking assigned-zone creation", async () => {
    const user = userEvent.setup();
    mocks.activities.mockReturnValue({
      ...query(undefined),
      isError: true,
      isSuccess: false,
      error: new Error("Unavailable"),
    });
    mount(protectedPage(), "ZONE_LEADER");
    await user.selectOptions(
      screen.getByLabelText(en.zone, { exact: true }),
      "zone-1",
    );
    const create = screen.getByRole("button", { name: en.createSession });
    expect(create).toBeEnabled();
    await user.click(create);
    expect(mocks.create.mock.calls[0]?.[0]).toMatchObject({
      scope: "ZONE",
      zone_id: "zone-1",
    });
    expect(mocks.create.mock.calls[0]?.[0]).not.toHaveProperty("activity_id");
  });
  it("retains all session and report columns with accessible table names", () => {
    mount(protectedPage());
    const sessions = screen.getByRole("table", { name: en.sessions });
    const reports = screen.getByRole("table", { name: en.reports });
    expect(sessions.querySelectorAll("th[scope='col']")).toHaveLength(6);
    expect(reports.querySelectorAll("th[scope='col']")).toHaveLength(7);
  });

  it("retains all member recording columns with an accessible table name", () => {
    mount(<AttendanceSessionPanel session={session} onClose={vi.fn()} />);
    const members = screen.getByRole("table", { name: en.memberAttendance });
    expect(members.querySelectorAll("th[scope='col']")).toHaveLength(3);
  });
  it.each(["PASTOR", "ZONE_LEADER"])(
    "translates the authorized attendance route for %s and retains selected filters",
    async (role) => {
      const user = userEvent.setup();
      mount(protectedPage(), role);
      await user.selectOptions(screen.getByLabelText(en.filterStatus), "OPEN");
      await user.selectOptions(screen.getByLabelText(en.filterZone), "zone-1");
      await switchLanguage(user, "my");
      expect(
        screen.getByRole("heading", { name: my.management }),
      ).toBeInTheDocument();
      expect(screen.getByLabelText(my.filterStatus)).toHaveValue("OPEN");
      expect(screen.getByLabelText(my.filterZone)).toHaveValue("zone-1");
      expect(mocks.sessions).toHaveBeenLastCalledWith({
        status: "OPEN",
        zone_id: "zone-1",
      });
      expect(screen.getAllByText(my.openStatus).length).toBeGreaterThan(0);
      expect(screen.getByRole("option", { name: activityTitle })).toHaveValue(
        "activity-1",
      );
      expect(
        screen.queryByRole("option", { name: "Draft activity" }),
      ).not.toBeInTheDocument();
      await switchLanguage(user, "en");
      expect(
        screen.getByRole("heading", { name: en.management }),
      ).toBeInTheDocument();
    },
  );

  it("does not grant attendance access to a single-role Administrator", async () => {
    mount(protectedPage(), "ADMINISTRATOR");
    expect(await screen.findByText("Forbidden test route")).toBeInTheDocument();
    expect(mocks.sessions).not.toHaveBeenCalled();
  });

  it("keeps session creation fields and original zone/activity payload across a language change", async () => {
    const user = userEvent.setup();
    mount(<AttendanceManagementPage />);
    fireEvent.change(screen.getByLabelText(en.sessionDate), {
      target: { value: "2026-02-01" },
    });
    fireEvent.change(screen.getByLabelText(en.startTime), {
      target: { value: "08:45" },
    });
    await user.selectOptions(
      screen.getByLabelText(en.zone, { exact: true }),
      "zone-1",
    );
    await user.selectOptions(
      screen.getByLabelText(en.relatedActivity),
      "activity-1",
    );
    await switchLanguage(user, "my");
    expect(screen.getByLabelText(my.sessionDate)).toHaveValue("2026-02-01");
    expect(screen.getByLabelText(my.startTime)).toHaveValue("08:45");
    expect(screen.getByLabelText(my.zone, { exact: true })).toHaveValue(
      "zone-1",
    );
    expect(screen.getByLabelText(my.relatedActivity)).toHaveValue("activity-1");
    await user.click(screen.getByRole("button", { name: my.createSession }));
    expect(mocks.create).toHaveBeenCalledWith(
      {
        date: "2026-02-01",
        start_time: "08:45",
        scope: "ZONE",
        zone_id: "zone-1",
        activity_id: "activity-1",
      },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it("preserves the church-wide scope code without adding a zone to the payload", async () => {
    const user = userEvent.setup();
    mount(<AttendanceManagementPage />);
    await user.selectOptions(
      screen.getByLabelText(en.zone, { exact: true }),
      "zone-1",
    );
    await user.selectOptions(
      screen.getByLabelText(en.attendanceScope),
      "CHURCH_WIDE",
    );
    await switchLanguage(user, "my");
    expect(screen.getByLabelText(my.attendanceScope)).toHaveValue(
      "CHURCH_WIDE",
    );
    expect(
      screen.queryByLabelText(my.zone, { exact: true }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: my.createSession }));
    const payload = mocks.create.mock.calls[0]?.[0];
    expect(payload).toMatchObject({ scope: "CHURCH_WIDE" });
    expect(payload).not.toHaveProperty("zone_id");
  });

  it("localizes lifecycle confirmations without changing session IDs or acting on cancellation", async () => {
    const user = userEvent.setup();
    const confirm = vi
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValue(true);
    mocks.sessions.mockReturnValue(query([draft, session]));
    mount(<AttendanceManagementPage />);
    await switchLanguage(user, "my");
    await user.click(screen.getByRole("button", { name: my.open }));
    expect(confirm).toHaveBeenLastCalledWith(my.openConfirm);
    expect(mocks.open).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: my.open }));
    expect(mocks.open).toHaveBeenCalledWith(draft.id);
    await user.click(screen.getByRole("button", { name: my.close }));
    expect(confirm).toHaveBeenLastCalledWith(my.closeConfirm);
    expect(mocks.close).toHaveBeenCalledWith(session.id);
  });

  it("shows one session panel and resets draft selections only when another session is selected", async () => {
    const user = userEvent.setup();
    mocks.sessions.mockReturnValue(query([session, second]));
    mount(<AttendanceManagementPage />);
    await user.click(
      screen.getAllByRole("button", { name: en.manageAttendance })[0],
    );
    expect(
      screen.getAllByRole("heading", { name: en.manageSession }),
    ).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: en.present }));
    expect(screen.getByRole("button", { name: en.present })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await switchLanguage(user, "my");
    expect(screen.getByRole("button", { name: my.present })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(
      screen.getAllByRole("button", { name: my.manageAttendance })[1],
    );
    expect(
      screen.getAllByRole("heading", { name: my.manageSession }),
    ).toHaveLength(1);
    expect(screen.getByRole("button", { name: my.present })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(
      screen.getByRole("button", { name: saveName(0, "my") }),
    ).toBeDisabled();
    expect(mocks.session).toHaveBeenLastCalledWith(second.id);
  });

  it("retains Unicode search and attendance draft and submits unchanged PRESENT/ABSENT codes", async () => {
    const user = userEvent.setup();
    mount(
      <AttendanceSessionPanel session={session} onClose={vi.fn()} />,
      "ZONE_LEADER",
    );
    await user.type(
      screen.getByPlaceholderText(en.searchPlaceholder),
      memberName,
    );
    await user.click(screen.getByRole("button", { name: en.absent }));
    await switchLanguage(user, "my");
    expect(screen.getByPlaceholderText(my.searchPlaceholder)).toHaveValue(
      memberName,
    );
    expect(screen.getByRole("button", { name: my.absent })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(mocks.members).toHaveBeenLastCalledWith(
      expect.objectContaining({
        search: memberName,
        zone_id: "zone-1",
        page: 1,
      }),
    );
    await user.click(screen.getByRole("button", { name: saveName(1, "my") }));
    expect(mocks.record).toHaveBeenCalledWith(
      {
        sessionId: session.id,
        payload: { records: [{ member_id: member.id, status: "ABSENT" }] },
      },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
    await user.click(screen.getByRole("button", { name: my.present }));
    await user.click(screen.getByRole("button", { name: saveName(1, "my") }));
    expect(mocks.record).toHaveBeenLastCalledWith(
      {
        sessionId: session.id,
        payload: { records: [{ member_id: member.id, status: "PRESENT" }] },
      },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it("preserves visitor input, rejects negative and fractional counts, and sends a numeric value", async () => {
    const user = userEvent.setup();
    mount(<AttendanceSessionPanel session={session} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(en.numberVisitors), {
      target: { value: "-1" },
    });
    expect(screen.getByRole("button", { name: en.saveVisitor })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(en.numberVisitors), {
      target: { value: "1.5" },
    });
    expect(screen.getByRole("button", { name: en.saveVisitor })).toBeDisabled();
    expect(mocks.saveVisitor).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(en.numberVisitors), {
      target: { value: "7" },
    });
    await switchLanguage(user, "my");
    expect(screen.getByLabelText(my.numberVisitors)).toHaveValue(7);
    await user.click(screen.getByRole("button", { name: my.saveVisitor }));
    expect(mocks.saveVisitor).toHaveBeenCalledWith(
      { sessionId: session.id, payload: { count: 7 } },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it("keeps closed sessions read-only in Burmese", async () => {
    const user = userEvent.setup();
    mocks.session.mockReturnValue(query(closed));
    mount(<AttendanceSessionPanel session={closed} onClose={vi.fn()} />);
    await switchLanguage(user, "my");
    expect(screen.getByText(my.notOpen)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: my.present })).toBeDisabled();
    expect(screen.getByRole("button", { name: my.absent })).toBeDisabled();
    expect(screen.getByLabelText(my.numberVisitors)).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: my.saveVisitor }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: saveName(0, "my") }),
    ).not.toBeInTheDocument();
    expect(mocks.record).not.toHaveBeenCalled();
    expect(mocks.saveVisitor).not.toHaveBeenCalled();
  });

  it("localizes reports and retains raw date filter values", async () => {
    const user = userEvent.setup();
    mount(<AttendanceManagementPage />);
    fireEvent.change(screen.getByLabelText(en.startDate), {
      target: { value: "2026-01-01" },
    });
    fireEvent.change(screen.getByLabelText(en.endDate), {
      target: { value: "2026-01-31" },
    });
    await switchLanguage(user, "my");
    expect(
      screen.getByRole("heading", { name: my.reports }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(my.startDate)).toHaveValue("2026-01-01");
    expect(screen.getByLabelText(my.endDate)).toHaveValue("2026-01-31");
    expect(mocks.report).toHaveBeenLastCalledWith({
      start_date: "2026-01-01",
      end_date: "2026-01-31",
    });
    expect(
      screen.getAllByText(formatAttendanceDate(session.date, "my-MM")).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(formatAttendanceTime(session.start_time, "my-MM")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        new Intl.NumberFormat("my-MM", { useGrouping: false }).format(12),
      ),
    ).toBeInTheDocument();
  });

  it("localizes query errors and disables recording when saved attendance cannot be loaded", async () => {
    const user = userEvent.setup();
    mocks.records.mockReturnValue({
      ...query([]),
      isError: true,
      error: backendError(en.mustOpen),
    });
    mount(<AttendanceSessionPanel session={session} onClose={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: en.present }));
    await switchLanguage(user, "my");
    expect(screen.getByRole("alert")).toHaveTextContent(my.mustOpen);
    expect(
      screen.getByRole("button", { name: saveName(1, "my") }),
    ).toBeDisabled();
    expect(mocks.record).not.toHaveBeenCalled();
  });

  it("localizes empty sessions and reports", async () => {
    const user = userEvent.setup();
    mocks.sessions.mockReturnValue(query([]));
    mocks.report.mockReturnValue(query({ results: [] }));
    mount(<AttendanceManagementPage />);
    await switchLanguage(user, "my");
    expect(screen.getByText(my.noSessions)).toBeInTheDocument();
    expect(screen.getByText(my.noReport)).toBeInTheDocument();
  });

  it("pairs translation keys, preserves placeholders, formats wall-clock values, and safely localizes errors", () => {
    expect(Object.keys(my).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(my[key]).toMatch(/[\u1000-\u109F]/);
      expect((my[key].match(/\{\w+\}/g) ?? []).sort()).toEqual(
        (en[key].match(/\{\w+\}/g) ?? []).sort(),
      );
    }
    expect(formatAttendanceTime("00:05:00", "en")).toBe("00:05");
    expect(formatAttendanceTime("23:59:00", "en")).toBe("23:59");
    expect(formatAttendanceDate("invalid", "en")).toBe("—");
    expect(
      attendanceErrorMessage(
        backendError(en.visitorInteger),
        my.saveVisitorError,
        "my",
      ),
    ).toBe(my.visitorInteger);
    expect(
      attendanceErrorMessage(
        backendError("Unrecognized internal detail"),
        my.saveVisitorError,
        "my",
      ),
    ).toBe(my.saveVisitorError);
    expect(
      attendanceErrorMessage(
        backendError("Unrecognized internal detail"),
        en.saveVisitorError,
        "en",
      ),
    ).toBe("Unrecognized internal detail");
  });
});
