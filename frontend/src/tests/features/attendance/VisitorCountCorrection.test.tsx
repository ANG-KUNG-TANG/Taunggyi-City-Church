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
import { apiClient } from "@/api/client";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { AttendanceSessionPanel } from "@/features/attendance/components/AttendanceSessionPanel";
import { attendanceService } from "@/features/attendance/services/attendanceService";
import {
  visitorCorrectionLabels,
  visitorCorrectionErrorMessage,
} from "@/features/attendance/i18n/visitorCorrectionLabels";
import type {
  AttendanceSession,
  VisitorCount,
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
const en = visitorCorrectionLabels.en;
const my = visitorCorrectionLabels.my;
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
const record: VisitorCount = {
  id: "visitor-1",
  session: session.id,
  count: 7,
  recorded_by: "leader-1",
  recorded_at: stamp,
  updated_by: null,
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
function fill(count = "0", reason = "  စာရင်းမှားယွင်းခဲ့သည်  ") {
  fireEvent.change(screen.getByLabelText(en.count), {
    target: { value: count },
  });
  fireEvent.change(screen.getByLabelText(en.reason), {
    target: { value: reason },
  });
}
beforeEach(() => {
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  vi.clearAllMocks();
  mocks.session.mockReturnValue(query(session));
  mocks.records.mockReturnValue(query([]));
  mocks.members.mockReturnValue(
    query({ count: 0, next: null, previous: null, results: [] }),
  );
  mocks.visitor.mockReturnValue(query(record));
  vi.spyOn(attendanceService, "correctVisitorCount").mockResolvedValue({
    ...record,
    count: 0,
  });
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  document.documentElement.lang = "en";
  vi.restoreAllMocks();
});
describe("Closed-session visitor count correction", () => {
  it("shows an independent Pastor correction form and keeps ordinary closed visitor recording disabled", () => {
    mount();
    expect(screen.getByRole("heading", { name: en.title })).toBeInTheDocument();
    expect(
      screen.getByLabelText(attendanceLabels.en.numberVisitors),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: en.save })).toBeDisabled();
  });
  it.each(["ZONE_LEADER", "ADMINISTRATOR"])(
    "does not expose correction to %s",
    (role) => {
      mount(role);
      expect(
        screen.queryByRole("heading", { name: en.title }),
      ).not.toBeInTheDocument();
    },
  );
  it.each(["DRAFT", "OPEN", "ARCHIVED"] as const)(
    "does not expose correction in %s sessions",
    (status) => {
      const current = { ...session, status };
      mocks.session.mockReturnValue(query(current));
      mount("PASTOR", current);
      expect(
        screen.queryByRole("heading", { name: en.title }),
      ).not.toBeInTheDocument();
    },
  );
  it("hides the correction when there is no saved record or the record belongs to another session", () => {
    mocks.visitor.mockReturnValue(query(null));
    const view = mount();
    expect(
      screen.queryByRole("heading", { name: en.title }),
    ).not.toBeInTheDocument();
    view.unmount();
    mocks.visitor.mockReturnValue(
      query({ ...record, session: "other-session" }),
    );
    mount();
    expect(
      screen.queryByRole("heading", { name: en.title }),
    ).not.toBeInTheDocument();
  });
  it("hides correction after failed session or visitor queries", () => {
    mocks.visitor.mockReturnValue({
      ...query(record),
      isError: true,
      error: denied,
    });
    const view = mount();
    expect(
      screen.queryByRole("heading", { name: en.title }),
    ).not.toBeInTheDocument();
    view.unmount();
    mocks.visitor.mockReturnValue(query(record));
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
  it("rejects blank, negative, fractional, excessive and unchanged counts and invalid reasons", () => {
    mount();
    for (const count of ["", "-1", "1.5", "2147483648", "7"]) {
      fill(count, "Correction");
      expect(screen.getByRole("button", { name: en.save })).toBeDisabled();
    }
    for (const reason of [" ", "x".repeat(501)]) {
      fill("0", reason);
      expect(screen.getByRole("button", { name: en.save })).toBeDisabled();
    }
    expect(attendanceService.correctVisitorCount).not.toHaveBeenCalled();
  });
  it("retains a Unicode draft across language switching, sends numeric zero and refreshes reports", async () => {
    const { user, invalidation } = mount();
    fill();
    await user.selectOptions(
      screen.getByRole("combobox", { name: translations.en.common.language }),
      "my",
    );
    expect(screen.getByLabelText(my.count)).toHaveValue(0);
    expect(screen.getByLabelText(my.reason)).toHaveValue("  စာရင်းမှားယွင်းခဲ့သည်  ");
    await user.click(screen.getByRole("button", { name: my.save }));
    expect(window.confirm).toHaveBeenCalledWith(my.confirm);
    await waitFor(() =>
      expect(attendanceService.correctVisitorCount).toHaveBeenCalledWith(
        session.id,
        { count: 0, reason: "စာရင်းမှားယွင်းခဲ့သည်" },
      ),
    );
    expect(await screen.findByText(my.saved)).toBeInTheDocument();
    expect(invalidation).toHaveBeenCalledWith({ queryKey: ["attendance"] });
    expect(invalidation).toHaveBeenCalledWith({
      queryKey: ["operational-reports", "attendance"],
    });
    expect(invalidation).toHaveBeenCalledWith({ queryKey: ["dashboard"] });
  });
  it("does not mutate on cancellation", async () => {
    vi.mocked(window.confirm).mockReturnValue(false);
    const { user } = mount();
    fill();
    await user.click(screen.getByRole("button", { name: en.save }));
    expect(attendanceService.correctVisitorCount).not.toHaveBeenCalled();
    expect(screen.getByLabelText(en.count)).toHaveValue(0);
  });
  it("retains the rejected draft and safely retranslates the error", async () => {
    vi.mocked(attendanceService.correctVisitorCount).mockRejectedValue(denied);
    const { user } = mount();
    fill();
    await user.click(screen.getByRole("button", { name: en.save }));
    expect(await screen.findByText(en.denied)).toBeInTheDocument();
    await user.selectOptions(
      screen.getByRole("combobox", { name: translations.en.common.language }),
      "my",
    );
    expect(screen.getByText(my.denied)).toBeInTheDocument();
    expect(screen.getByLabelText(my.reason)).toHaveValue("  စာရင်းမှားယွင်းခဲ့သည်  ");
    expect(
      screen.queryByText("internal permission detail"),
    ).not.toBeInTheDocument();
  });
  it("disables submission while visitor data refreshes", () => {
    mocks.visitor.mockReturnValue({ ...query(record), isFetching: true });
    mount();
    expect(screen.getByLabelText(en.count)).toBeDisabled();
    expect(screen.getByRole("button", { name: en.save })).toBeDisabled();
  });
  it("uses the existing visitor count endpoint with PATCH and unchanged payload", async () => {
    vi.mocked(attendanceService.correctVisitorCount).mockRestore();
    const patch = vi
      .spyOn(apiClient, "patch")
      .mockResolvedValue({ data: { ...record, count: 0 } });
    const payload = { count: 0, reason: "Correction" };
    expect(
      await attendanceService.correctVisitorCount(session.id, payload),
    ).toEqual({ ...record, count: 0 });
    expect(patch).toHaveBeenCalledWith(
      `/attendance/sessions/${session.id}/visitor-counts/`,
      payload,
    );
  });
  it("pairs all labels and suppresses unknown server details", () => {
    expect(Object.keys(my).sort()).toEqual(Object.keys(en).sort());
    for (const value of Object.values(my))
      expect(value).toMatch(/[\u1000-\u109f]/);
    expect(
      visitorCorrectionErrorMessage(
        {
          isAxiosError: true,
          response: { status: 500, data: { detail: "secret" } },
        },
        "en",
      ),
    ).toBe(en.failed);
  });
});
