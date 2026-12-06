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

function renderProfile(user: AuthUser | null) {
  window.history.replaceState({}, "", "/profile");

  return render(
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn().mockResolvedValue(undefined),
      }}
    >
      <QueryProvider>
        <LanguageProvider>
          <AppRouter />
        </LanguageProvider>
      </QueryProvider>
    </AuthContext.Provider>,
  );
}

const pastor: AuthUser = {
  id: "staff-1",
  email: "pastor@example.com",
  roles: [ROLE_CODES.PASTOR],
};

describe("Profile routes", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    document.documentElement.lang = "en";
    window.history.replaceState({}, "", "/");
  });

  it("redirects anonymous visitors to login", async () => {
    renderProfile(null);

    await waitFor(() => {
      expect(window.location.pathname).toBe("/login");
    });
  });

  it.each([
    [ROLE_CODES.ZONE_LEADER, "Zone Leader"],
    [ROLE_CODES.PASTOR, "Pastor"],
    [ROLE_CODES.ADMINISTRATOR, "Administrator"],
  ])("allows %s to view their own profile", async (role, label) => {
    renderProfile({
      ...pastor,
      roles: [role],
    });

    expect(
      await screen.findByRole("heading", {
        name: "My Profile",
      }),
    ).toBeInTheDocument();

    const profile = screen.getByRole("region", {
      name: "Account Information",
    });

    expect(within(profile).getByText(pastor.email)).toBeInTheDocument();

    expect(within(profile).getByText(label)).toBeInTheDocument();

    expect(window.location.pathname).toBe("/profile");
  });

  it("denies accounts without an authorized staff role", async () => {
    renderProfile({
      ...pastor,
      roles: [],
    });

    await waitFor(() => {
      expect(window.location.pathname).toBe("/forbidden");
    });
  });

  it("displays multiple assigned roles", async () => {
    renderProfile({
      ...pastor,
      roles: [ROLE_CODES.PASTOR, ROLE_CODES.ADMINISTRATOR],
    });

    const profile = await screen.findByRole("region", {
      name: "Account Information",
    });

    expect(within(profile).getByText("Pastor")).toBeInTheDocument();

    expect(within(profile).getByText("Administrator")).toBeInTheDocument();
  });

  it("displays the profile in Burmese", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "my");

    renderProfile(pastor);

    expect(
      await screen.findByRole("heading", {
        name: my.profile.title,
      }),
    ).toBeInTheDocument();

    const profile = screen.getByRole("region", {
      name: my.profile.accountInformation,
    });

    expect(within(profile).getByText(my.roles.pastor)).toBeInTheDocument();

    expect(within(profile).getByText(pastor.email)).toBeInTheDocument();
  });

  it("navigates from Profile to personal Settings", async () => {
    const user = userEvent.setup();

    renderProfile(pastor);

    const profile = await screen.findByRole("region", {
      name: "Account Information",
    });

    await user.click(
      within(profile).getByRole("link", {
        name: "Account Settings",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Account Settings",
      }),
    ).toBeInTheDocument();

    expect(window.location.pathname).toBe("/settings");
  });
});
