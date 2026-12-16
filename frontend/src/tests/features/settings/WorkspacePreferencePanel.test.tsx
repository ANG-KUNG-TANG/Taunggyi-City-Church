import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "@/auth/AuthContext";
import { ROLE_CODES } from "@/auth/auth.types";
import {
  clearAuthTokens,
  getAuthSessionVersion,
  setAuthTokens,
} from "@/auth/tokenStore";
import { WorkspacePreferenceProvider } from "@/features/settings/components/WorkspacePreferenceProvider";
import { WorkspacePreferencePanel } from "@/features/settings/components/WorkspacePreferencePanel";
import { useWorkspacePreferences } from "@/features/settings/hooks/WorkspacePreferenceContext";
import {
  DEFAULT_WORKSPACE_PREFERENCES,
  workspacePreferenceService,
} from "@/features/settings/services/workspacePreferenceService";
import { NotificationMenu } from "@/layouts/components/NotificationMenu";
import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { renderEnglish } from "@/tests/support/renderEnglish";

vi.mock(
  "@/features/settings/services/workspacePreferenceService",
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import("@/features/settings/services/workspacePreferenceService")
      >();
    return {
      ...original,
      workspacePreferenceService: { get: vi.fn(), save: vi.fn() },
    };
  },
);
function Applied() {
  const p = useWorkspacePreferences();
  return (
    <div
      data-testid="applied"
      data-theme={p.workspace_theme}
      data-density={p.workspace_density}
      data-collapsed={p.sidebar_collapsed}
      data-reduce-motion={p.reduce_motion}
    />
  );
}
function mount(role: string = ROLE_CODES.ADMINISTRATOR) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  renderEnglish(
    <AuthContext.Provider
      value={{
        user: { id: "owner", email: "owner@example.com", roles: [role] },
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <WorkspacePreferenceProvider
            accountId="owner"
            version={getAuthSessionVersion()}
          >
            <Applied />
            <WorkspacePreferencePanel />
            <NotificationMenu />
          </WorkspacePreferenceProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </AuthContext.Provider>,
  );
  return userEvent.setup();
}
beforeEach(() => {
  setAuthTokens({
    accessToken: "test-token",
    sessionId: "session",
    expiresIn: 900,
    expiresAt: "2099-01-01T00:00:00Z",
  });
  vi.mocked(workspacePreferenceService.get)
    .mockReset()
    .mockResolvedValue(DEFAULT_WORKSPACE_PREFERENCES);
  vi.mocked(workspacePreferenceService.save)
    .mockReset()
    .mockImplementation(async (_id, _version, values) => ({
      ...DEFAULT_WORKSPACE_PREFERENCES,
      ...values,
    }));
});
afterEach(() => {
  cleanup();
  clearAuthTokens();
  vi.restoreAllMocks();
});

describe("Workspace preferences", () => {
  it("applies saved appearance to the shared workspace context", async () => {
    const user = mount();
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Color theme" }),
      "dark",
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Workspace density" }),
      "comfortable",
    );
    await user.click(
      screen.getByRole("checkbox", { name: "Collapse sidebar by default" }),
    );
    await user.click(screen.getByRole("checkbox", { name: "Reduce motion" }));
    expect(screen.getByTestId("applied")).toHaveAttribute(
      "data-theme",
      "light",
    );
    await user.click(screen.getByRole("button", { name: "Save preferences" }));
    await screen.findByText("Preferences saved.");
    expect(screen.getByTestId("applied")).toHaveAttribute("data-theme", "dark");
    expect(screen.getByTestId("applied")).toHaveAttribute(
      "data-density",
      "comfortable",
    );
    expect(screen.getByTestId("applied")).toHaveAttribute(
      "data-collapsed",
      "true",
    );
    expect(screen.getByTestId("applied")).toHaveAttribute(
      "data-reduce-motion",
      "true",
    );
    expect(workspacePreferenceService.save).toHaveBeenCalledWith(
      "owner",
      getAuthSessionVersion(),
      {
        workspace_theme: "dark",
        workspace_density: "comfortable",
        sidebar_collapsed: true,
        reduce_motion: true,
      },
    );
  });
  it("cancels unsaved edits", async () => {
    const user = mount();
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Color theme" }),
      "dark",
    );
    await user.click(screen.getByRole("button", { name: "Cancel changes" }));
    expect(screen.getByRole("combobox", { name: "Color theme" })).toHaveValue(
      "light",
    );
    expect(workspacePreferenceService.save).not.toHaveBeenCalled();
  });
  it("resets defaults only after confirmation by saving", async () => {
    vi.mocked(workspacePreferenceService.get).mockResolvedValue({
      ...DEFAULT_WORKSPACE_PREFERENCES,
      workspace_theme: "dark",
      notify_activities: false,
    });
    const user = mount();
    expect(
      await screen.findByRole("combobox", { name: "Color theme" }),
    ).toHaveValue("dark");
    await user.click(screen.getByRole("button", { name: "Reset defaults" }));
    expect(screen.getByTestId("applied")).toHaveAttribute("data-theme", "dark");
    await user.click(screen.getByRole("button", { name: "Save preferences" }));
    await waitFor(() =>
      expect(screen.getByTestId("applied")).toHaveAttribute(
        "data-theme",
        "light",
      ),
    );
  });
  it("reports a safe error without applying a failed save", async () => {
    vi.mocked(workspacePreferenceService.save).mockRejectedValueOnce(
      new Error("private server error"),
    );
    const user = mount();
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Color theme" }),
      "dark",
    );
    await user.click(screen.getByRole("button", { name: "Save preferences" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to save preferences",
    );
    expect(screen.getByTestId("applied")).toHaveAttribute(
      "data-theme",
      "light",
    );
    expect(screen.queryByText("private server error")).not.toBeInTheDocument();
  });
  it("does not request disabled updates or administrative data for a zone leader", async () => {
    vi.mocked(workspacePreferenceService.get).mockResolvedValue({
      ...DEFAULT_WORKSPACE_PREFERENCES,
      notify_announcements: false,
      notify_activities: false,
      notify_administration: true,
    });
    const get = vi.spyOn(apiClient, "get");
    const user = mount(ROLE_CODES.ZONE_LEADER);
    expect(
      await screen.findByRole("checkbox", { name: "Administrative updates" }),
    ).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Account updates" }));
    expect(await screen.findByText("No recent updates.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
  it("requests administrative audit updates only when enabled for an administrator", async () => {
    vi.mocked(workspacePreferenceService.get).mockResolvedValue({
      ...DEFAULT_WORKSPACE_PREFERENCES,
      notify_announcements: false,
      notify_activities: false,
      notify_administration: true,
    });
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: {
        count: 1,
        next: null,
        previous: null,
        results: [{ id: "audit-1", occurred_at: new Date().toISOString() }],
      },
    });
    const user = mount();
    await user.click(
      await screen.findByRole("button", { name: "Account updates" }),
    );
    expect(
      await screen.findByRole("link", {
        name: /Recent administrative audit entries shown/,
      }),
    ).toHaveAttribute("href", "/administration/audit-logs");
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith(
      API_ENDPOINTS.administration.auditLogs,
      expect.objectContaining({
        params: { page: 1, page_size: 10 },
        expectedAuthSessionVersion: getAuthSessionVersion(),
      }),
    );
  });
  it("shows recent published announcements and links to the real article", async () => {
    vi.mocked(workspacePreferenceService.get).mockResolvedValue({
      ...DEFAULT_WORKSPACE_PREFERENCES,
      notify_activities: false,
    });
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: {
        results: [
          {
            id: "announcement-1",
            title: "Church gathering",
            status: "PUBLISHED",
            published_at: new Date().toISOString(),
          },
          {
            id: "old",
            title: "Old announcement",
            status: "PUBLISHED",
            published_at: "2000-01-01T00:00:00Z",
          },
          {
            id: "draft",
            title: "Private draft",
            status: "DRAFT",
            published_at: new Date().toISOString(),
          },
        ],
      },
    });
    const user = mount();
    await user.click(
      await screen.findByRole("button", { name: "Account updates" }),
    );
    expect(
      await screen.findByRole("link", { name: /Church gathering/ }),
    ).toHaveAttribute("href", "/public/announcements/announcement-1");
    expect(screen.queryByText("Old announcement")).not.toBeInTheDocument();
    expect(screen.queryByText("Private draft")).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      API_ENDPOINTS.announcements.publicList,
      expect.objectContaining({
        expectedAuthSessionVersion: getAuthSessionVersion(),
      }),
    );
  });
});
