import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearAuthTokens,
  getAuthSessionVersion,
  setAuthTokens,
} from "@/auth/tokenStore";
import { SecurityHistoryPanel } from "@/features/settings/components/SecurityHistoryPanel";
import {
  securityHistoryService,
  type SecurityHistory,
} from "@/features/settings/services/securityHistoryService";
import { renderEnglish } from "@/tests/support/renderEnglish";

vi.mock(
  "@/features/settings/services/securityHistoryService",
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import("@/features/settings/services/securityHistoryService")
      >();
    return { ...original, securityHistoryService: { list: vi.fn() } };
  },
);
const time = "2026-12-16T00:00:00Z";
const history: SecurityHistory = {
  page: 1,
  page_count: 2,
  total: 11,
  events: [
    {
      id: "success",
      kind: "login_success",
      browser: "Chrome",
      operating_system: "macOS",
      count: 1,
      occurred_at: time,
    },
    {
      id: "failed",
      kind: "login_failed",
      browser: "",
      operating_system: "",
      count: 3,
      occurred_at: time,
    },
  ],
};
const empty: SecurityHistory = { page: 1, page_count: 1, total: 0, events: [] };
function mount() {
  renderEnglish(<SecurityHistoryPanel />);
  return userEvent.setup();
}
beforeEach(() => {
  setAuthTokens({
    accessToken: "test-token",
    sessionId: "test-session",
    expiresIn: 900,
    expiresAt: time,
  });
  vi.mocked(securityHistoryService.list).mockReset().mockResolvedValue(history);
});
afterEach(() => {
  cleanup();
  clearAuthTokens();
});

describe("Personal security history", () => {
  it("shows event types, device labels and grouped attempts", async () => {
    mount();
    expect(await screen.findByText("Chrome · macOS")).toBeInTheDocument();
    expect(screen.getByText("Attempts: 3")).toBeInTheDocument();
    expect(screen.getByText("Unknown device")).toBeInTheDocument();
    expect(screen.getByText("Events: 11 · Page 1 of 2")).toBeInTheDocument();
    expect(securityHistoryService.list).toHaveBeenCalledWith(
      { kind: "all", days: 30, page: 1 },
      getAuthSessionVersion(),
      expect.any(AbortSignal),
    );
  });
  it("filters by event type and resets the page", async () => {
    const user = mount();
    await screen.findByText("Chrome · macOS");
    vi.mocked(securityHistoryService.list).mockResolvedValue(empty);
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Event type" }),
      "password_changed",
    );
    expect(
      await screen.findByText("No security events in this period."),
    ).toBeInTheDocument();
    expect(securityHistoryService.list).toHaveBeenLastCalledWith(
      { kind: "password_changed", days: 30, page: 1 },
      getAuthSessionVersion(),
      expect.any(AbortSignal),
    );
  });
  it("filters by date range", async () => {
    const user = mount();
    await screen.findByText("Chrome · macOS");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Date range" }),
      "7",
    );
    await waitFor(() =>
      expect(securityHistoryService.list).toHaveBeenLastCalledWith(
        { kind: "all", days: 7, page: 1 },
        getAuthSessionVersion(),
        expect.any(AbortSignal),
      ),
    );
  });
  it("paginates and disables unavailable navigation", async () => {
    const user = mount();
    await screen.findByText("Chrome · macOS");
    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeDisabled();
    vi.mocked(securityHistoryService.list).mockResolvedValue({
      ...history,
      page: 2,
    });
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(
      await screen.findByText("Events: 11 · Page 2 of 2"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });
  it("reports safe errors and allows retry", async () => {
    vi.mocked(securityHistoryService.list).mockRejectedValueOnce(
      new Error("private data"),
    );
    const user = mount();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load security history",
    );
    expect(screen.queryByText("private data")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Refresh security history" }),
    );
    expect(await screen.findByText("Chrome · macOS")).toBeInTheDocument();
  });
});
