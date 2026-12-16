import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearAuthTokens,
  getAuthSessionVersion,
  setAuthTokens,
} from "@/auth/tokenStore";
import { SessionManagementPanel } from "@/features/settings/components/SessionManagementPanel";
import {
  sessionService,
  type PersonalSession,
} from "@/features/settings/services/sessionService";
import { renderEnglish } from "@/tests/support/renderEnglish";

vi.mock("@/features/settings/services/sessionService", () => ({
  sessionService: { list: vi.fn(), revoke: vi.fn() },
}));
const time = "2026-12-16T00:00:00Z";
const current: PersonalSession = {
  id: "current",
  current: true,
  browser: "Chrome",
  operating_system: "macOS",
  started_at: time,
  last_issued_at: time,
  expires_at: time,
};
const other: PersonalSession = {
  ...current,
  id: "other",
  current: false,
  browser: "Safari",
  operating_system: "iOS",
};
function mount() {
  renderEnglish(<SessionManagementPanel />);
  return userEvent.setup();
}
beforeEach(() => {
  setAuthTokens({
    accessToken: "test-token",
    sessionId: current.id,
    expiresIn: 900,
    expiresAt: time,
  });
  vi.mocked(sessionService.list)
    .mockReset()
    .mockResolvedValue([current, other]);
  vi.mocked(sessionService.revoke).mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  clearAuthTokens();
});

describe("Personal sessions", () => {
  it("lists current and other sessions and protects the current one", async () => {
    mount();
    expect(await screen.findByText("Chrome · macOS")).toBeInTheDocument();
    expect(screen.getByText("Current session")).toBeInTheDocument();
    expect(screen.getByText("Safari · iOS")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Sign out$/ })).toHaveLength(
      1,
    );
  });
  it("confirms single revocation and refreshes the list", async () => {
    const user = mount();
    await screen.findByText("Safari · iOS");
    await user.click(screen.getByRole("button", { name: /^Sign out$/ }));
    expect(sessionService.revoke).not.toHaveBeenCalled();
    vi.mocked(sessionService.list).mockResolvedValue([current]);
    await user.click(screen.getByRole("button", { name: "Confirm sign out" }));
    await waitFor(() =>
      expect(screen.queryByText("Safari · iOS")).not.toBeInTheDocument(),
    );
    expect(sessionService.revoke).toHaveBeenCalledWith(
      "other",
      getAuthSessionVersion(),
    );
    expect(screen.getByText("Current session")).toBeInTheDocument();
  });
  it("can cancel bulk revocation", async () => {
    const user = mount();
    await screen.findByText("Safari · iOS");
    await user.click(
      screen.getByRole("button", { name: "Sign out all other devices" }),
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(sessionService.revoke).not.toHaveBeenCalled();
    expect(screen.getByText("Safari · iOS")).toBeInTheDocument();
  });
  it("revokes all other sessions while keeping the current session", async () => {
    const user = mount();
    await screen.findByText("Safari · iOS");
    await user.click(
      screen.getByRole("button", { name: "Sign out all other devices" }),
    );
    vi.mocked(sessionService.list).mockResolvedValue([current]);
    await user.click(screen.getByRole("button", { name: "Confirm sign out" }));
    await waitFor(() =>
      expect(screen.queryByText("Safari · iOS")).not.toBeInTheDocument(),
    );
    expect(sessionService.revoke).toHaveBeenCalledWith(
      null,
      getAuthSessionVersion(),
    );
    expect(screen.getByText("Current session")).toBeInTheDocument();
  });
  it("retries failed loads and shows a safe error for failed revocations", async () => {
    vi.mocked(sessionService.list).mockRejectedValueOnce(
      new Error("private error"),
    );
    const user = mount();
    const region = screen.getByRole("region", { name: "Active sessions" });
    expect(await within(region).findByRole("alert")).toHaveTextContent(
      "Unable to load sessions",
    );
    await user.click(screen.getByRole("button", { name: "Refresh sessions" }));
    await screen.findByText("Safari · iOS");
    vi.mocked(sessionService.revoke).mockRejectedValueOnce(
      new Error("private error"),
    );
    await user.click(screen.getByRole("button", { name: /^Sign out$/ }));
    await user.click(screen.getByRole("button", { name: "Confirm sign out" }));
    expect(await within(region).findByRole("alert")).toHaveTextContent(
      "Unable to end the session",
    );
    expect(region).not.toHaveTextContent("private error");
    expect(screen.getByText("Safari · iOS")).toBeInTheDocument();
  });
});
