import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { AttendanceSessionPanel } from "@/features/attendance/components/AttendanceSessionPanel";
import { attendanceService } from "@/features/attendance/services/attendanceService";
import {
  attendanceCorrectionLabels,
  correctionErrorMessage,
} from "@/features/attendance/i18n/attendanceCorrectionLabels";
import type {
  AttendanceSession,
  MemberAttendance,
} from "@/features/attendance/types/attendance.types";
import { attendanceLabels } from "@/features/attendance/i18n/attendanceLabels";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  members: vi.fn(),
  records: vi.fn(),
  visitor: vi.fn(),
}));
vi.mock(
  "@/features/attendance/hooks/useAttendance",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@/features/attendance/hooks/useAttendance")
    >()),
    useAttendanceSession: mocks.session,
    useMemberAttendance: mocks.records,
    useVisitorCount: mocks.visitor,
  }),
);
vi.mock("@/features/members/hooks/useMembers", () => ({
  useMembers: mocks.members,
}));
const en = attendanceCorrectionLabels.en;
const my = attendanceCorrectionLabels.my;
const stamp = "2026-12-01T09:00:00Z";
const session: AttendanceSession = {
  id: "session-1",
  activity: null,
  date: "2026-12-01",
  start_time: "09:00:00",
  scope: "ZONE",
  zone: "zone-1",
  status: "CLOSED",
  created_by: "pastor-1",
  updated_by: null,
  created_at: stamp,
  updated_at: stamp,
};
const record: MemberAttendance = {
  id: "record-1",
  session: session.id,
  member: "member-1",
  status: "ABSENT",
  recorded_by: "pastor-1",
  recorded_at: stamp,
  updated_by: null,
  updated_at: stamp,
};
const member = {
  id: record.member,
  full_name: "မောင်မောင်",
  phone: "09123456789",
  zone: "zone-1",
  zone_name: "North Zone",
  is_active: true,
  created_at: stamp,
  updated_at: stamp,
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
const denied = {
  isAxiosError: true,
  response: { status: 403, data: { detail: "internal permission detail" } },
};
function mount(role = "PASTOR", currentSession = session) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidation = vi.spyOn(client, "invalidateQueries");
  const view = render(
    <AuthContext.Provider
      value={{
        user: { id: "staff-1", email: "staff@example.com", roles: [role] },
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <QueryClientProvider client={client}>
        <LanguageProvider>
          <LanguageSelector />
          <AttendanceSessionPanel session={currentSession} onClose={vi.fn()} />
        </LanguageProvider>
      </QueryClientProvider>
    </AuthContext.Provider>,
  );
  return { ...view, invalidation, user: userEvent.setup() };
}
async function fill(
  user: ReturnType<typeof userEvent.setup>,
  reason = "  စာရင်းမှားယွင်းခဲ့သည်  ",
) {
  await user.selectOptions(screen.getByLabelText(en.record), record.id);
  await user.selectOptions(screen.getByLabelText(en.newStatus), "PRESENT");
  fireEvent.change(screen.getByLabelText(en.reason), {
    target: { value: reason },
  });
}
beforeEach(() => {
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  vi.clearAllMocks();
  mocks.session.mockReturnValue(query(session));
  mocks.records.mockReturnValue(query([record]));
  mocks.members.mockReturnValue(
    query({ count: 1, next: null, previous: null, results: [member] }),
  );
  mocks.visitor.mockReturnValue(query(null));
  vi.spyOn(attendanceService, "correctMemberAttendance").mockResolvedValue({
    ...record,
    status: "PRESENT",
  });
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  document.documentElement.lang = "en";
  vi.restoreAllMocks();
});
describe("Closed-session member attendance correction", () => {
  it("shows the separate correction workflow to a Pastor while ordinary attendance stays read-only", () => {
    mount();
    expect(screen.getByRole("heading", { name: en.title })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: attendanceLabels.en.present }),
    ).toBeDisabled();
    expect(
      screen.getByLabelText(attendanceLabels.en.numberVisitors),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: en.save })).toBeDisabled();
  });
  it.each(["ZONE_LEADER", "ADMINISTRATOR"])(
    "does not expose corrections to %s",
    (role) => {
      mount(role);
      expect(
        screen.queryByRole("heading", { name: en.title }),
      ).not.toBeInTheDocument();
      expect(attendanceService.correctMemberAttendance).not.toHaveBeenCalled();
    },
  );
  it.each(["DRAFT", "OPEN", "ARCHIVED"] as const)(
    "does not expose corrections in a %s session",
    (status) => {
      const current = { ...session, status };
      mocks.session.mockReturnValue(query(current));
      mount("PASTOR", current);
      expect(
        screen.queryByRole("heading", { name: en.title }),
      ).not.toBeInTheDocument();
    },
  );
  it("does not expose corrections for missing records or failed session/record queries", () => {
    mocks.records.mockReturnValue(query([]));
    const view = mount();
    expect(
      screen.queryByRole("heading", { name: en.title }),
    ).not.toBeInTheDocument();
    view.unmount();
    mocks.records.mockReturnValue({
      ...query([record]),
      isError: true,
      error: denied,
    });
    const failed = mount();
    expect(
      screen.queryByRole("heading", { name: en.title }),
    ).not.toBeInTheDocument();
    failed.unmount();
    mocks.records.mockReturnValue(query([record]));
    mocks.session.mockReturnValue({
      ...query(session),
      isError: true,
      error: denied,
    });
    mount();
    expect(
      screen.queryByRole("heading", { name: en.title }),
    ).not.toBeInTheDocument();
  });
  it("requires a changed status and a nonblank reason of at most 500 characters", async () => {
    const { user } = mount();
    await fill(user, "   ");
    expect(screen.getByRole("button", { name: en.save })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(en.reason), {
      target: { value: "x".repeat(501) },
    });
    expect(screen.getByRole("button", { name: en.save })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(en.reason), {
      target: { value: "correct" },
    });
    fireEvent.change(screen.getByLabelText(en.newStatus), {
      target: { value: "ABSENT" },
    });
    expect(screen.getByRole("button", { name: en.save })).toBeDisabled();
    expect(attendanceService.correctMemberAttendance).not.toHaveBeenCalled();
  });
  it("preserves the Unicode draft and exact correction payload when switching language", async () => {
    const { user, invalidation } = mount();
    await fill(user);
    await user.selectOptions(
      screen.getByRole("combobox", { name: translations.en.common.language }),
      "my",
    );
    expect(screen.getByLabelText(my.record)).toHaveValue(record.id);
    expect(screen.getByLabelText(my.newStatus)).toHaveValue("PRESENT");
    expect(screen.getByLabelText(my.reason)).toHaveValue("  စာရင်းမှားယွင်းခဲ့သည်  ");
    await user.click(screen.getByRole("button", { name: my.save }));
    expect(window.confirm).toHaveBeenCalledWith(my.confirm);
    await waitFor(() =>
      expect(attendanceService.correctMemberAttendance).toHaveBeenCalledWith(
        record.id,
        { status: "PRESENT", reason: "စာရင်းမှားယွင်းခဲ့သည်" },
      ),
    );
    expect(await screen.findByText(my.saved)).toBeInTheDocument();
    expect(invalidation).toHaveBeenCalledWith({ queryKey: ["attendance"] });
    expect(invalidation).toHaveBeenCalledWith({
      queryKey: ["operational-reports", "attendance"],
    });
    expect(invalidation).toHaveBeenCalledWith({ queryKey: ["dashboard"] });
  });
  it("does not send a mutation when confirmation is cancelled", async () => {
    vi.mocked(window.confirm).mockReturnValue(false);
    const { user } = mount();
    await fill(user);
    await user.click(screen.getByRole("button", { name: en.save }));
    expect(attendanceService.correctMemberAttendance).not.toHaveBeenCalled();
    expect(screen.getByLabelText(en.record)).toHaveValue(record.id);
  });
  it("preserves a rejected correction draft and retranslates a safe error", async () => {
    vi.mocked(attendanceService.correctMemberAttendance).mockRejectedValue(
      denied,
    );
    const { user } = mount();
    await fill(user);
    await user.click(screen.getByRole("button", { name: en.save }));
    expect(await screen.findByText(en.denied)).toBeInTheDocument();
    await user.selectOptions(
      screen.getByRole("combobox", { name: translations.en.common.language }),
      "my",
    );
    expect(screen.getByText(my.denied)).toBeInTheDocument();
    expect(screen.getByLabelText(my.record)).toHaveValue(record.id);
    expect(screen.getByLabelText(my.reason)).toHaveValue("  စာရင်းမှားယွင်းခဲ့သည်  ");
    expect(
      screen.queryByText("internal permission detail"),
    ).not.toBeInTheDocument();
  });
  it("keeps existing records selectable by original ID even when their member is not on the current search page", () => {
    mocks.members.mockReturnValue(
      query({ count: 0, next: null, previous: null, results: [] }),
    );
    mount();
    expect(
      screen.getByRole("option", { name: /Member ID · member-1/ }),
    ).toHaveValue(record.id);
  });
  it("disables correction submission while session or record data is being refreshed", async () => {
    mocks.records.mockReturnValue({ ...query([record]), isFetching: true });
    mount();
    expect(screen.getByLabelText(en.record)).toBeDisabled();
    expect(screen.getByRole("button", { name: en.save })).toBeDisabled();
  });
  it("pairs resource keys and does not display unknown server details", () => {
    expect(Object.keys(my).sort()).toEqual(Object.keys(en).sort());
    for (const value of Object.values(my))
      expect(value).toMatch(/[\u1000-\u109f]/);
    expect(
      correctionErrorMessage(
        {
          isAxiosError: true,
          response: { status: 500, data: { detail: "secret" } },
        },
        "en",
      ),
    ).toBe(en.failed);
  });
});
