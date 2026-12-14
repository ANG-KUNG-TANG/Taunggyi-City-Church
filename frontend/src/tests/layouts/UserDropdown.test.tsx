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

/* -------------------------------------------------------------------------- */
/* Test account                                                               */
/* -------------------------------------------------------------------------- */

const pastor: AuthUser = {
  id: "staff-1",
  email: "pastor@example.com",
  roles: [ROLE_CODES.PASTOR],
};

/* -------------------------------------------------------------------------- */
/* Test helpers                                                               */
/* -------------------------------------------------------------------------- */

function mount(account: AuthUser = pastor, path = "/profile") {
  window.history.replaceState({}, "", path);

  const logout = vi.fn().mockResolvedValue(undefined);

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

function trigger() {
  return screen.getByRole("button", {
    name: "Account menu",
  });
}

function panel() {
  return screen.getByRole("region", {
    name: "Account menu",
  });
}

/* -------------------------------------------------------------------------- */
/* Test lifecycle                                                             */
/* -------------------------------------------------------------------------- */

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();

  localStorage.clear();

  document.documentElement.lang = "en";

  window.history.replaceState({}, "", "/");
});

/* -------------------------------------------------------------------------- */
/* Sidebar and account navigation tests                                       */
/* -------------------------------------------------------------------------- */

describe("Sidebar account navigation", () => {
  it("places account control in the sidebar and opens upward", async () => {
    const { user } = mount();

    expect(
      within(screen.getByRole("complementary")).getByRole("button", {
        name: "Account menu",
      }),
    ).toBe(trigger());

    expect(trigger()).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger());

    expect(panel()).toHaveClass("bottom-full");

    expect(within(panel()).getByText(pastor.email)).toBeInTheDocument();

    expect(within(panel()).getByText("Pastor")).toBeInTheDocument();
  });

  it("opens Profile from Settings", async () => {
    const { user } = mount(pastor, "/settings");

    await user.click(trigger());

    await user.click(
      within(panel()).getByRole("link", {
        name: "My Profile",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "My Profile",
      }),
    ).toBeInTheDocument();

    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("opens Settings from Profile", async () => {
    const { user } = mount();

    await user.click(trigger());

    await user.click(
      within(panel()).getByRole("link", {
        name: "Settings",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Account Settings",
      }),
    ).toBeInTheDocument();
  });

  it("supports keyboard opening and Escape focus restoration", async () => {
    const { user } = mount();

    trigger().focus();

    await user.keyboard("{Enter}");

    expect(panel()).toBeVisible();

    await user.tab();

    await user.keyboard("{Escape}");

    expect(trigger()).toHaveFocus();

    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on outside click", async () => {
    const { user } = mount();

    await user.click(trigger());

    await user.click(
      screen.getByRole("heading", {
        name: "My Profile",
      }),
    );

    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("closes when focus leaves the account control", async () => {
    const { user } = mount();

    await user.click(trigger());

    await user.tab();
    await user.tab();
    await user.tab();
    await user.tab();

    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("delegates logout to the existing authentication action", async () => {
    const { user, logout } = mount();

    await user.click(trigger());

    await user.click(
      within(panel()).getByRole("button", {
        name: "Logout",
      }),
    );

    expect(logout).toHaveBeenCalledTimes(1);
  });

  it("localizes the menu when language changes", async () => {
    const { user } = mount();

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

    const menu = screen.getByRole("region", {
      name: my.profile.accountMenu,
    });

    expect(
      within(menu).getByRole("link", {
        name: my.profile.title,
      }),
    ).toBeInTheDocument();

    expect(within(menu).getByText(my.roles.pastor)).toBeInTheDocument();
  });

  it("preserves multiple and unknown role labels", async () => {
    const { user } = mount({
      ...pastor,

      roles: [ROLE_CODES.PASTOR, ROLE_CODES.ADMINISTRATOR, "CUSTOM_ROLE"],
    });

    await user.click(trigger());

    expect(
      within(panel()).getByText("Pastor, Administrator, CUSTOM_ROLE"),
    ).toBeInTheDocument();
  });

  it.each([
    {
      role: ROLE_CODES.ZONE_LEADER,

      visible: ["Church Pulse", "Members", "Attendance", "Reports"],
    },

    {
      role: ROLE_CODES.PASTOR,

      visible: [
        "Church Pulse",
        "Members",
        "Attendance",
        "Zones",
        "Activities",
        "Announcements",
        "Reports",
        "Finance",
      ],
    },

    {
      role: ROLE_CODES.ADMINISTRATOR,

      visible: [
        "Church Pulse",
        "Activities",
        "Announcements",
        "Finance",
        "Administration",
      ],
    },
  ])("preserves permission-filtered links for $role", ({ role, visible }) => {
    mount({
      ...pastor,
      roles: [role],
    });

    const nav = screen.getByRole("navigation", {
      name: "Main Menu",
    });

    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.textContent?.trim()),
    ).toEqual(visible);

    expect(
      within(nav).queryByRole("link", {
        name: "Settings",
      }),
    ).not.toBeInTheDocument();

    if (role !== ROLE_CODES.ADMINISTRATOR) {
      expect(nav.querySelector('[data-sidebar-section="footer"]')).toBeNull();
    }
  });

  it("keeps Administration in the footer and Settings in the account menu", async () => {
    const { user } = mount({
      ...pastor,
      roles: [ROLE_CODES.ADMINISTRATOR],
    });

    const nav = screen.getByRole("navigation", {
      name: "Main Menu",
    });

    const administration = within(nav).getByRole("link", {
      name: "Administration",
    });

    expect(
      administration.closest('[data-sidebar-section="footer"]'),
    ).not.toBeNull();

    expect(
      within(nav).queryByRole("link", {
        name: "Settings",
      }),
    ).not.toBeInTheDocument();

    await user.click(trigger());

    expect(
      within(panel()).getByRole("link", {
        name: "Settings",
      }),
    ).toHaveAttribute("href", "/settings");
  });
});
