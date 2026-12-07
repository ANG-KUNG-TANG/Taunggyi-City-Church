import { cleanup, render, screen, within } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { MemoryRouter } from "react-router-dom";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext } from "@/auth/AuthContext";

import { ROLE_CODES } from "@/auth/auth.types";

import type { AuthUser } from "@/auth/auth.types";

import { LanguageProvider } from "@/i18n/LanguageProvider";

import { LANGUAGE_STORAGE_KEY } from "@/i18n/config";

import {
  MATRIX_ROLES,
  PERMISSION_MATRIX,
} from "@/permissions/permissionMatrix";

import { RolesPermissionMatrixPage } from "@/features/administration/pages/RolesPermissionMatrixPage";

import { permissionMatrixLabels } from "@/features/administration/i18n/permissionMatrixLabels";

import { staffManagementService } from "@/features/administration/services/staffManagementService";

import type { StaffRole } from "@/features/administration/types/staffManagement.types";

const en = permissionMatrixLabels.en;

const my = permissionMatrixLabels.my;

const roles: StaffRole[] = [
  {
    id: "role-1",
    code: ROLE_CODES.ADMINISTRATOR,
    name: "Administrator",
    description: null,
    is_system_role: true,
  },

  {
    id: "role-2",
    code: ROLE_CODES.PASTOR,
    name: "Pastor",
    description: null,
    is_system_role: true,
  },

  {
    id: "role-3",
    code: ROLE_CODES.ZONE_LEADER,
    name: "Zone Leader",
    description: null,
    is_system_role: true,
  },
];

function createUser(userRoles: string[]): AuthUser {
  return {
    id: "permission-matrix-test-user",
    email: "staff@example.com",
    roles: userRoles,
  };
}

const administrator = createUser([ROLE_CODES.ADMINISTRATOR]);

function mount(account: AuthUser | null = administrator) {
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
        user: account,
        isAuthenticated: account !== null,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <MemoryRouter>
            <RolesPermissionMatrixPage />
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>
    </AuthContext.Provider>,
  );

  return userEvent.setup();
}

beforeEach(() => {
  localStorage.clear();

  document.documentElement.lang = "en";

  vi.spyOn(staffManagementService, "listRoles").mockResolvedValue(roles);
});

afterEach(() => {
  cleanup();

  vi.restoreAllMocks();

  localStorage.clear();

  document.documentElement.lang = "en";
});

describe("Roles and Permission Matrix page", () => {
  it("renders all documented capability-role combinations", () => {
    mount();

    expect(
      screen.getByRole("heading", {
        name: en.title,
      }),
    ).toBeInTheDocument();

    const table = screen.getByRole("table", {
      name: en.matrix,
    });

    const capabilityHeaders = within(table)
      .getAllByRole("rowheader")
      .filter((header) => header.getAttribute("scope") === "row");

    expect(capabilityHeaders).toHaveLength(20);

    for (const entry of PERMISSION_MATRIX) {
      const header = within(table).getByRole("rowheader", {
        name: en.capabilities[entry.id],
      });

      const row = header.closest("tr");

      if (!row) {
        throw new Error(`Missing table row: ${entry.id}`);
      }

      const cells = within(row).getAllByRole("cell");

      expect(cells).toHaveLength(4);

      expect(cells.map((cell) => cell.textContent)).toEqual(
        MATRIX_ROLES.map((role) => en.access[entry.access[role]]),
      );
    }
  });

  it("loads existing staff role definitions from the API", async () => {
    mount();

    const section = screen.getByRole("region", {
      name: en.roleDefinitions,
    });

    expect(
      await within(section).findByText("ADMINISTRATOR"),
    ).toBeInTheDocument();

    expect(within(section).getByText("PASTOR")).toBeInTheDocument();

    expect(within(section).getByText("ZONE_LEADER")).toBeInTheDocument();

    expect(within(section).getAllByRole("listitem")).toHaveLength(3);

    expect(within(section).queryByText("PUBLIC")).not.toBeInTheDocument();

    expect(within(section).getByText(en.publicNotice)).toBeInTheDocument();

    expect(staffManagementService.listRoles).toHaveBeenCalledTimes(1);
  });

  it("handles an empty role definitions response", async () => {
    vi.mocked(staffManagementService.listRoles).mockResolvedValueOnce([]);

    mount();

    expect(await screen.findByText(en.noRoles)).toBeInTheDocument();

    expect(
      screen.getByRole("table", {
        name: en.matrix,
      }),
    ).toBeInTheDocument();
  });

  it("handles role loading errors and supports retry", async () => {
    vi.mocked(staffManagementService.listRoles).mockRejectedValueOnce(
      new Error("Network error"),
    );

    const user = mount();

    expect(await screen.findByRole("alert")).toHaveTextContent(en.loadError);

    await user.click(
      screen.getByRole("button", {
        name: en.retry,
      }),
    );

    expect(await screen.findByText("ADMINISTRATOR")).toBeInTheDocument();

    expect(staffManagementService.listRoles).toHaveBeenCalledTimes(2);
  });

  it("displays loading feedback while fetching roles", () => {
    vi.mocked(staffManagementService.listRoles).mockReturnValueOnce(
      new Promise<StaffRole[]>(() => undefined),
    );

    mount();

    expect(screen.getByText(en.loading)).toBeInTheDocument();
  });

  it.each([ROLE_CODES.PASTOR, ROLE_CODES.ZONE_LEADER, "UNKNOWN_ROLE"])(
    "denies %s without requesting role definitions",
    (role) => {
      mount(createUser([role]));

      expect(screen.getByRole("alert")).toHaveTextContent(en.restricted);

      expect(screen.queryByRole("table")).not.toBeInTheDocument();

      expect(staffManagementService.listRoles).not.toHaveBeenCalled();
    },
  );

  it("denies anonymous access without requesting roles", () => {
    mount(null);

    expect(screen.getByRole("alert")).toHaveTextContent(en.restricted);

    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    expect(staffManagementService.listRoles).not.toHaveBeenCalled();
  });

  it("supports accounts with Administrator and Pastor roles", () => {
    mount(createUser([ROLE_CODES.ADMINISTRATOR, ROLE_CODES.PASTOR]));

    expect(
      screen.getByRole("table", {
        name: en.matrix,
      }),
    ).toBeInTheDocument();

    expect(screen.getByText(en.multipleRolesNotice)).toBeInTheDocument();
  });

  it("localizes the complete permission matrix into Burmese", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "my");

    mount();

    expect(
      screen.getByRole("heading", {
        name: my.title,
      }),
    ).toBeInTheDocument();

    const table = screen.getByRole("table", {
      name: my.matrix,
    });

    expect(
      within(table).getByRole("columnheader", {
        name: my.public,
      }),
    ).toBeInTheDocument();

    for (const entry of PERMISSION_MATRIX) {
      const header = within(table).getByRole("rowheader", {
        name: my.capabilities[entry.id],
      });

      const row = header.closest("tr");

      if (!row) {
        throw new Error(`Missing Burmese table row: ${entry.id}`);
      }

      expect(
        within(row)
          .getAllByRole("cell")
          .map((cell) => cell.textContent),
      ).toEqual(MATRIX_ROLES.map((role) => my.access[entry.access[role]]));
    }

    expect(await screen.findByText("ADMINISTRATOR")).toBeInTheDocument();
  });
});
