import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppRouter } from "@/app/router";
import { QueryProvider } from "@/app/providers";
import { AuthContext } from "@/auth/AuthContext";
import { ROLE_CODES } from "@/auth/auth.types";
import type { AuthUser } from "@/auth/auth.types";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { my } from "@/i18n/locales/my";

const pastor: AuthUser = {
  id: "staff-1",
  email: "pastor@example.com",
  roles: [ROLE_CODES.PASTOR],
};

function renderAccountNavigation(
  account: AuthUser = pastor,
  path = "/profile",
) {
  const logout = vi.fn().mockResolvedValue(undefined);

  window.history.replaceState({}, "", path);

  render(
    <AuthContext.Provider
      value={{
        user: account,
        isAuthenticated: true,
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

  return {
    user: userEvent.setup(),
    logout,
  };
}

function accountTrigger() {
  return screen.getByRole("button", {
    name: "Account menu",
  });
}

function accountPanel() {
  return screen.getByRole("region", {
    name: "Account menu",
  });
}

describe("Account navigation", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    document.documentElement.lang = "en";
    window.history.replaceState({}, "", "/");
  });

  it("opens the account menu and displays current account information", async () => {
    const { user } = renderAccountNavigation();

    expect(accountTrigger()).toHaveAttribute("aria-expanded", "false");

    await user.click(accountTrigger());

    expect(accountTrigger()).toHaveAttribute("aria-expanded", "true");

    expect(within(accountPanel()).getByText(pastor.email)).toBeInTheDocument();

    expect(within(accountPanel()).getByText("Pastor")).toBeInTheDocument();
  });

  it("navigates from the account menu to Profile", async () => {
    const { user } = renderAccountNavigation(pastor, "/settings");

    await user.click(accountTrigger());

    await user.click(
      within(accountPanel()).getByRole("link", {
        name: "My Profile",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "My Profile",
      }),
    ).toBeInTheDocument();

    expect(window.location.pathname).toBe("/profile");

    expect(accountTrigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("navigates from the account menu to Settings", async () => {
    const { user } = renderAccountNavigation();

    await user.click(accountTrigger());

    await user.click(
      within(accountPanel()).getByRole("link", {
        name: "Settings",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Account Settings",
      }),
    ).toBeInTheDocument();

    expect(window.location.pathname).toBe("/settings");

    expect(accountTrigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("supports keyboard opening and Escape dismissal", async () => {
    const { user } = renderAccountNavigation();

    accountTrigger().focus();

    await user.keyboard("{Enter}");

    expect(accountPanel()).toBeVisible();

    await user.tab();
    await user.keyboard("{Escape}");

    expect(accountTrigger()).toHaveAttribute("aria-expanded", "false");

    expect(accountTrigger()).toHaveFocus();
  });

  it("dismisses the account menu after an outside click", async () => {
    const { user } = renderAccountNavigation();

    await user.click(accountTrigger());

    await user.click(
      screen.getByRole("heading", {
        name: "My Profile",
      }),
    );

    expect(accountTrigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("dismisses the account menu when focus leaves it", async () => {
    const { user } = renderAccountNavigation();

    await user.click(accountTrigger());

    await user.tab();
    await user.tab();
    await user.tab();
    await user.tab();

    expect(
      screen.getByRole("link", {
        name: "Account Settings",
      }),
    ).toHaveFocus();

    expect(accountTrigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("uses the existing logout action", async () => {
    const { user, logout } = renderAccountNavigation();

    await user.click(accountTrigger());

    await user.click(
      within(accountPanel()).getByRole("button", {
        name: "Logout",
      }),
    );

    expect(logout).toHaveBeenCalledTimes(1);

    expect(accountTrigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("localizes the account menu after switching language", async () => {
    const { user } = renderAccountNavigation();

    await user.selectOptions(
      screen.getByRole("combobox", {
        name: "Language",
      }),
      "my",
    );

    await user.click(
      screen.getByRole("button", {
        name: my.profile.accountMenu,
      }),
    );

    const panel = screen.getByRole("region", {
      name: my.profile.accountMenu,
    });

    expect(
      within(panel).getByRole("link", {
        name: my.profile.title,
      }),
    ).toBeInTheDocument();

    expect(within(panel).getByText(my.roles.pastor)).toBeInTheDocument();

    expect(within(panel).getByText(pastor.email)).toBeInTheDocument();
  });

  it("displays multiple roles and preserves unknown role codes", async () => {
    const { user } = renderAccountNavigation({
      ...pastor,
      roles: [ROLE_CODES.PASTOR, ROLE_CODES.ADMINISTRATOR, "CUSTOM_ROLE"],
    });

    await user.click(accountTrigger());

    expect(
      within(accountPanel()).getByText("Pastor, Administrator, CUSTOM_ROLE"),
    ).toBeInTheDocument();
  });
});

describe("Staff sidebar permissions", () => {
  it.each([
    {
      role: ROLE_CODES.ZONE_LEADER,
      visible: ["Dashboard", "Members", "Attendance", "Reports", "Settings"],
    },
    {
      role: ROLE_CODES.PASTOR,
      visible: [
        "Dashboard",
        "Members",
        "Attendance",
        "Zones",
        "Activities",
        "Announcements",
        "Reports",
        "Finance",
        "Settings",
      ],
    },
    {
      role: ROLE_CODES.ADMINISTRATOR,
      visible: [
        "Dashboard",
        "Activities",
        "Announcements",
        "Finance",
        "Administration",
        "Settings",
      ],
    },
  ])("preserves the sidebar permissions for $role", ({ role, visible }) => {
    renderAccountNavigation({
      ...pastor,
      roles: [role],
    });

    const sidebar = screen.getByRole("navigation", {
      name: "Main Menu",
    });

    const labels = within(sidebar)
      .getAllByRole("link")
      .map((link) => link.textContent?.trim());

    expect(labels).toEqual(visible);
  });
});
