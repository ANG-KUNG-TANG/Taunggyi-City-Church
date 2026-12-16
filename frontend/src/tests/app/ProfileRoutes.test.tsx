import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRouter } from "@/app/router";
import { QueryProvider } from "@/app/providers";
import { AuthContext } from "@/auth/AuthContext";
import { ROLE_CODES } from "@/auth/auth.types";
import type { AuthUser } from "@/auth/auth.types";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY } from "@/i18n/config";
import { my } from "@/i18n/locales/my";

vi.mock(
  "@/features/profile/services/profileService",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("@/features/profile/services/profileService")
      >();
    return {
      ...actual,
      profileService: {
        get: vi.fn(async (id: string) => ({
          id,
          first_name: "",
          last_name: "",
          display_name: "",
          phone_number: "",
          biography: "",
          created_at: "2026-01-01T00:00:00Z",
          is_active: true,
        })),
        update: vi.fn(),
      },
    };
  },
);

const pastor: AuthUser = {
  id: "staff-1",
  email: "pastor@example.com",
  roles: [ROLE_CODES.PASTOR],
};
function mount(account: AuthUser | null, path = "/profile") {
  window.history.replaceState({}, "", path);
  const logout = vi.fn().mockResolvedValue(undefined);
  render(
    <AuthContext.Provider
      value={{
        user: account,
        isAuthenticated: account !== null,
        isLoading: false,
        login: vi.fn(),
        logout,
      }}
    >
      <QueryProvider>
        <LanguageProvider>
          <AppRouter />
        </LanguageProvider>
      </QueryProvider>
    </AuthContext.Provider>,
  );
  return { user: userEvent.setup(), logout };
}
beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.lang = "en";
  window.history.replaceState({}, "", "/");
});

describe("Protected personal routes", () => {
  it.each(["/profile", "/settings"])(
    "redirects anonymous users from %s",
    async (path) => {
      mount(null, path);
      await waitFor(() => expect(window.location.pathname).toBe("/login"));
    },
  );
  it.each(["/profile", "/settings"])(
    "rejects roleless accounts at %s",
    async (path) => {
      mount({ ...pastor, roles: [] }, path);
      await waitFor(() => expect(window.location.pathname).toBe("/forbidden"));
    },
  );
  it.each([
    [ROLE_CODES.ZONE_LEADER, "Zone Leader"],
    [ROLE_CODES.PASTOR, "Pastor"],
    [ROLE_CODES.ADMINISTRATOR, "Administrator"],
  ])("allows %s to view Profile", async (role, label) => {
    mount({ ...pastor, roles: [role] });
    const region = await screen.findByRole("region", {
      name: "Account Information",
    });
    expect(within(region).getByText(pastor.email)).toBeInTheDocument();
    expect(within(region).getByText(label)).toBeInTheDocument();
  });
  it("localizes Profile without changing account data", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "my");
    mount(pastor);
    const region = await screen.findByRole("region", {
      name: my.profile.accountInformation,
    });
    expect(within(region).getByText(my.roles.pastor)).toBeInTheDocument();
    expect(within(region).getByText(pastor.email)).toBeInTheDocument();
  });
  it("displays all assigned roles", async () => {
    mount({ ...pastor, roles: [ROLE_CODES.PASTOR, ROLE_CODES.ADMINISTRATOR] });
    const region = await screen.findByRole("region", {
      name: "Account Information",
    });
    expect(within(region).getByText("Pastor")).toBeInTheDocument();
    expect(within(region).getByText("Administrator")).toBeInTheDocument();
  });
  it("keeps account identity and roles read-only", async () => {
    mount({ ...pastor, roles: [ROLE_CODES.PASTOR, ROLE_CODES.ADMINISTRATOR] });
    const region = await screen.findByRole("region", {
      name: "Account Information",
    });
    expect(within(region).getByText(pastor.email)).toBeInTheDocument();
    expect(within(region).getByText("Pastor")).toBeInTheDocument();
    expect(within(region).getByText("Administrator")).toBeInTheDocument();
    expect(within(region).queryByRole("textbox")).not.toBeInTheDocument();
    expect(within(region).queryByRole("button")).not.toBeInTheDocument();
    expect(
      within(region).getByRole("link", { name: "Account Settings" }),
    ).toHaveAttribute("href", "/settings");
  });

  it("links to personal Settings", async () => {
    const { user } = mount(pastor);
    await user.click(
      within(
        await screen.findByRole("region", { name: "Account Information" }),
      ).getByRole("link", { name: "Account Settings" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Account Settings" }),
    ).toBeInTheDocument();
  });
});
