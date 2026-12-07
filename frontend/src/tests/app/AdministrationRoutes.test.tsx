import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppRouter } from "@/app/router";
import { QueryProvider } from "@/app/providers";

import { AuthContext } from "@/auth/AuthContext";
import { ROLE_CODES } from "@/auth/auth.types";
import type { AuthUser } from "@/auth/auth.types";

import { LanguageProvider } from "@/i18n/LanguageProvider";

/*
 * Mock only the administration page contents.
 *
 * The application router, DashboardLayout, Sidebar,
 * authentication guards and language provider remain real.
 */

vi.mock("@/features/administration/pages/AdministrationPage", () => ({
  AdministrationPage: () => <h1>Administration Route Content</h1>,
}));

vi.mock("@/features/administration/pages/StaffManagementPage", () => ({
  StaffManagementPage: () => <h1>Staff Directory Route Content</h1>,
}));

vi.mock("@/features/administration/pages/StaffAccountDetailsPage", () => ({
  StaffAccountDetailsPage: () => <h1>Staff Details Route Content</h1>,
}));

vi.mock("@/features/administration/pages/RolesPermissionMatrixPage", () => ({
  RolesPermissionMatrixPage: () => (
    <h1>Roles Permission Matrix Route Content</h1>
  ),
}));

vi.mock("@/features/administration/pages/SystemConfigurationPage", () => ({
  SystemConfigurationPage: () => <h1>System Configuration Route Content</h1>,
}));

const administrationRoutes = [
  ["/administration", "Administration Route Content"],
  ["/administration/configuration", "System Configuration Route Content"],
  ["/administration/roles", "Roles Permission Matrix Route Content"],
  ["/administration/staff", "Staff Directory Route Content"],
  ["/administration/staff/staff-1", "Staff Details Route Content"],
] as const;

function createUser(roles: string[]): AuthUser {
  return {
    id: "viewer-1",
    email: "staff@example.com",
    roles,
  };
}

function mount(account: AuthUser | null, path: string) {
  window.history.replaceState({}, "", path);

  return render(
    <AuthContext.Provider
      value={{
        user: account,
        isAuthenticated: account !== null,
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

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = "en";
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.lang = "en";

  window.history.replaceState({}, "", "/");
});

describe("Protected administration routes", () => {
  it.each(administrationRoutes)(
    "renders %s inside the shared dashboard layout",
    async (path, heading) => {
      mount(createUser([ROLE_CODES.ADMINISTRATOR]), path);

      const pageHeading = await screen.findByRole("heading", {
        name: heading,
      });

      expect(pageHeading).toBeInTheDocument();

      const main = screen.getByRole("main");

      expect(
        within(main).getByRole("heading", {
          name: heading,
        }),
      ).toBeInTheDocument();

      expect(
        screen.getByRole("navigation", {
          name: "Main Menu",
        }),
      ).toBeInTheDocument();

      expect(
        screen.getAllByRole("heading", {
          name: heading,
        }),
      ).toHaveLength(1);

      expect(window.location.pathname).toBe(path);
    },
  );

  it.each(administrationRoutes)(
    "redirects anonymous visitors away from %s",
    async (path, heading) => {
      mount(null, path);

      await waitFor(() => {
        expect(window.location.pathname).toBe("/login");
      });

      expect(
        screen.queryByRole("heading", {
          name: heading,
        }),
      ).not.toBeInTheDocument();
    },
  );

  it.each(administrationRoutes)(
    "denies Pastor access to %s",
    async (path, heading) => {
      mount(createUser([ROLE_CODES.PASTOR]), path);

      await waitFor(() => {
        expect(window.location.pathname).toBe("/forbidden");
      });

      expect(
        screen.queryByRole("heading", {
          name: heading,
        }),
      ).not.toBeInTheDocument();
    },
  );

  it.each(administrationRoutes)(
    "denies Zone Leader access to %s",
    async (path, heading) => {
      mount(createUser([ROLE_CODES.ZONE_LEADER]), path);

      await waitFor(() => {
        expect(window.location.pathname).toBe("/forbidden");
      });

      expect(
        screen.queryByRole("heading", {
          name: heading,
        }),
      ).not.toBeInTheDocument();
    },
  );

  it.each(administrationRoutes)(
    "denies roleless staff access to %s",
    async (path, heading) => {
      mount(createUser([]), path);

      await waitFor(() => {
        expect(window.location.pathname).toBe("/forbidden");
      });

      expect(
        screen.queryByRole("heading", {
          name: heading,
        }),
      ).not.toBeInTheDocument();
    },
  );
});
