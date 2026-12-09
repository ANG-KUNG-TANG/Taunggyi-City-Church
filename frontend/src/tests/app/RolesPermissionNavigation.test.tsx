import { cleanup, render, screen, within } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppRouter } from "@/app/router";

import { AuthContext } from "@/auth/AuthContext";
import { ROLE_CODES } from "@/auth/auth.types";

import { LanguageProvider } from "@/i18n/LanguageProvider";

import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";

import { permissionMatrixLabels } from "@/features/administration/i18n/permissionMatrixLabels";

import { administrationService } from "@/features/administration/services/administrationService";

import { staffManagementService } from "@/features/administration/services/staffManagementService";

function mount() {
  window.history.replaceState({}, "", "/administration");

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });

  render(
    <AuthContext.Provider
      value={{
        user: {
          id: "matrix-navigation-admin",
          email: "admin@example.com",
          roles: [ROLE_CODES.ADMINISTRATOR],
        },
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn().mockResolvedValue(undefined),
      }}
    >
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <AppRouter />
        </LanguageProvider>
      </QueryClientProvider>
    </AuthContext.Provider>,
  );

  return userEvent.setup();
}

beforeEach(() => {
  localStorage.clear();

  document.documentElement.lang = "en";

  vi.spyOn(administrationService, "getSummary").mockResolvedValue({
    staff: {
      total: 3,
      active: 3,
      inactive: 0,
    },
    roles: [
      ROLE_CODES.ADMINISTRATOR,
      ROLE_CODES.PASTOR,
      ROLE_CODES.ZONE_LEADER,
    ],
    audit_events: 0,
    system: {
      application: "Taunggyi City Church",
      api_version: "v1",
      timezone: "UTC",
      server_time: "2026-12-07T05:00:00Z",
      database_engine: "postgresql",
    },
  });

  vi.spyOn(administrationService, "getAuditLogs").mockResolvedValue({
    count: 0,
    next: null,
    previous: null,
    results: [],
  });

  vi.spyOn(staffManagementService, "listRoles").mockResolvedValue([
    {
      id: "role-admin",
      code: ROLE_CODES.ADMINISTRATOR,
      name: "Administrator",
      description: null,
      is_system_role: true,
    },
    {
      id: "role-pastor",
      code: ROLE_CODES.PASTOR,
      name: "Pastor",
      description: null,
      is_system_role: true,
    },
    {
      id: "role-zone-leader",
      code: ROLE_CODES.ZONE_LEADER,
      name: "Zone Leader",
      description: null,
      is_system_role: true,
    },
  ]);
});

afterEach(() => {
  cleanup();

  vi.restoreAllMocks();

  localStorage.clear();

  document.documentElement.lang = "en";

  window.history.replaceState({}, "", "/");
});

describe("Roles and Permission Matrix navigation", () => {
  it.each(["en", "my"] as const)(
    "supports administration navigation in %s",
    async (language) => {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);

      const labels = permissionMatrixLabels[language];

      const t = translations[language];

      const user = mount();

      const main = screen.getByRole("main");

      expect(
        await within(main).findByRole("heading", {
          name: t.common.administration,
        }),
      ).toBeInTheDocument();

      // Verify the existing staff management link.
      expect(
        within(main).getByRole("link", {
          name: new RegExp(t.staffManagement.manageStaff),
        }),
      ).toHaveAttribute("href", "/administration/staff");

      // Verify the existing System Modules section.
      const modules = within(main).getByRole("region", {
        name: t.administration.systemModules,
      });

      const moduleLink = within(modules).getByRole("link", {
        name: t.administration.roles,
      });

      expect(moduleLink).toHaveAttribute("href", "/administration/roles");

      // Open the matrix using its dedicated navigation card.
      const card = within(main).getByRole("link", {
        name: new RegExp(labels.title),
      });

      expect(card).toHaveAttribute("href", "/administration/roles");

      await user.click(card);

      expect(
        await screen.findByRole("heading", {
          name: labels.title,
        }),
      ).toBeInTheDocument();

      expect(window.location.pathname).toBe("/administration/roles");

      expect(
        within(screen.getByRole("main")).getByRole("table", {
          name: labels.matrix,
        }),
      ).toBeInTheDocument();

      expect(await screen.findByText("ADMINISTRATOR")).toBeInTheDocument();

      expect(staffManagementService.listRoles).toHaveBeenCalled();

      expect(screen.getAllByRole("navigation").length).toBeGreaterThan(0);

      // Return through the real back-navigation link.
      await user.click(
        screen.getByRole("link", {
          name: labels.back,
        }),
      );

      expect(
        await within(screen.getByRole("main")).findByRole("heading", {
          name: t.common.administration,
        }),
      ).toBeInTheDocument();

      expect(window.location.pathname).toBe("/administration");

      // Open the matrix through the System Modules link.
      const updatedModules = screen.getByRole("region", {
        name: t.administration.systemModules,
      });

      await user.click(
        within(updatedModules).getByRole("link", {
          name: t.administration.roles,
        }),
      );

      expect(
        await screen.findByRole("table", {
          name: labels.matrix,
        }),
      ).toBeInTheDocument();

      expect(window.location.pathname).toBe("/administration/roles");
    },
  );
});
