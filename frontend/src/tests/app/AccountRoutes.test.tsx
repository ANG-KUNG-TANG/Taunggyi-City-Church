import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppRouter } from "@/app/router";
import { QueryProvider } from "@/app/providers";
import { AuthContext } from "@/auth/AuthContext";
import { ROLE_CODES } from "@/auth/auth.types";
import type { AuthUser } from "@/auth/auth.types";
import { LanguageProvider } from "@/i18n/LanguageProvider";

function renderSettings(user: AuthUser | null) {
  window.history.replaceState({}, "", "/settings");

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

describe("Account routes", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    document.documentElement.lang = "en";
    window.history.replaceState({}, "", "/");
  });

  it("redirects anonymous visitors away from Settings", async () => {
    renderSettings(null);

    await waitFor(() => {
      expect(window.location.pathname).toBe("/login");
    });

    expect(
      screen.queryByRole("heading", {
        name: "Account Settings",
      }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ROLE_CODES.ZONE_LEADER,
    ROLE_CODES.PASTOR,
    ROLE_CODES.ADMINISTRATOR,
  ])("allows %s to access personal Settings", async (role) => {
    renderSettings({
      id: "staff-1",
      email: "staff@example.com",
      roles: [role],
    });

    expect(
      await screen.findByRole("heading", {
        name: "Account Settings",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("navigation", {
        name: "Main Menu",
      }),
    ).toBeInTheDocument();

    expect(window.location.pathname).toBe("/settings");
  });

  it("denies access to accounts without an authorized staff role", async () => {
    renderSettings({
      id: "staff-2",
      email: "staff@example.com",
      roles: [],
    });

    await waitFor(() => {
      expect(window.location.pathname).toBe("/forbidden");
    });

    expect(
      screen.queryByRole("heading", {
        name: "Account Settings",
      }),
    ).not.toBeInTheDocument();
  });
});
