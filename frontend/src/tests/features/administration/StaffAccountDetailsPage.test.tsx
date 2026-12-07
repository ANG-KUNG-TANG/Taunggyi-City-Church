import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { MemoryRouter, Route, Routes } from "react-router-dom";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext } from "@/auth/AuthContext";
import { ROLE_CODES } from "@/auth/auth.types";

import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY } from "@/i18n/config";
import { my } from "@/i18n/locales/my";

import { StaffAccountDetailsPage } from "@/features/administration/pages/StaffAccountDetailsPage";

import { staffManagementService } from "@/features/administration/services/staffManagementService";
import { staffLifecycleService } from "@/features/administration/services/staffLifecycleService";
import { administrationService } from "@/features/administration/services/administrationService";

import type {
  StaffAccount,
  StaffRole,
} from "@/features/administration/types/staffManagement.types";

const initialAccount: StaffAccount = {
  id: "staff-1",
  email: "leader@example.com",
  first_name: "Church",
  last_name: "Leader",
  is_active: true,
  preferred_language: "en",
  created_at: "2026-12-01T08:00:00Z",
  roles: ["ZONE_LEADER"],
};

const roleDefinitions: StaffRole[] = [
  {
    id: "role-1",
    code: "ZONE_LEADER",
    name: "Zone Leader",
    description: null,
    is_system_role: true,
  },
  {
    id: "role-2",
    code: "PASTOR",
    name: "Pastor",
    description: null,
    is_system_role: true,
  },
  {
    id: "role-3",
    code: "ADMINISTRATOR",
    name: "Administrator",
    description: null,
    is_system_role: true,
  },
];

const history = [
  {
    id: "history-1",
    role: "ZONE_LEADER",
    assigned_by_id: "admin-1",
    assigned_at: "2026-12-01T08:00:00Z",
    revoked_at: null,
  },
  {
    id: "history-2",
    role: "PASTOR",
    assigned_by_id: "admin-1",
    assigned_at: "2026-11-01T08:00:00Z",
    revoked_at: "2026-11-30T08:00:00Z",
  },
];

let currentAccount: StaffAccount;

function mount(
  roles: string[] = [ROLE_CODES.ADMINISTRATOR],
  viewerId = "admin-1",
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  });

  render(
    <AuthContext.Provider
      value={{
        user: {
          id: viewerId,
          email: "admin@example.com",
          roles,
        },
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <MemoryRouter initialEntries={["/administration/staff/staff-1"]}>
            <Routes>
              <Route
                path="/administration/staff/:id"
                element={<StaffAccountDetailsPage />}
              />
            </Routes>
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>
    </AuthContext.Provider>,
  );

  return userEvent.setup();
}

function confirmation() {
  return within(
    screen.getByRole("region", {
      name: "Confirm Account Change",
    }),
  );
}

beforeEach(() => {
  localStorage.clear();

  currentAccount = {
    ...initialAccount,
    roles: [...initialAccount.roles],
  };

  vi.spyOn(staffManagementService, "getStaff").mockImplementation(
    async () => currentAccount,
  );

  vi.spyOn(staffManagementService, "listRoles").mockResolvedValue(
    roleDefinitions,
  );

  vi.spyOn(staffLifecycleService, "setStatus").mockImplementation(
    async (_id, isActive) => {
      currentAccount = {
        ...currentAccount,
        is_active: isActive,
      };

      return currentAccount;
    },
  );

  vi.spyOn(staffLifecycleService, "changeRole").mockImplementation(
    async (_id, role, action) => {
      currentAccount = {
        ...currentAccount,
        roles:
          action === "assign"
            ? [...currentAccount.roles, role]
            : currentAccount.roles.filter((item) => item !== role),
      };

      return currentAccount;
    },
  );

  vi.spyOn(staffLifecycleService, "getRoleHistory").mockResolvedValue({
    count: 2,
    next: null,
    previous: null,
    results: history,
  });

  vi.spyOn(administrationService, "getSummary").mockResolvedValue({
    staff: {
      total: 3,
      active: 3,
      inactive: 0,
    },

    roles: ["ZONE_LEADER", "PASTOR", "ADMINISTRATOR"],

    audit_events: 10,

    system: {
      application: "Taunggyi City Church",
      api_version: "v1",
      timezone: "UTC",
      server_time: "2026-12-07T05:00:00Z",
      database_engine: "postgresql",
    },
  });
});

afterEach(() => {
  cleanup();

  vi.restoreAllMocks();

  localStorage.clear();

  document.documentElement.lang = "en";
});

describe("Staff account lifecycle", () => {
  it("renders account information and role history", async () => {
    mount();

    expect(
      await screen.findByRole("heading", {
        name: "Staff Account Details",
      }),
    ).toBeInTheDocument();

    const information = screen.getByRole("region", {
      name: "Account Information",
    });

    expect(
      within(information).getByText("leader@example.com"),
    ).toBeInTheDocument();

    const roleHistory = screen.getByRole("region", {
      name: "Role Assignment History",
    });

    expect(await within(roleHistory).findByText("Revoked")).toBeInTheDocument();

    expect(within(roleHistory).getByText("Current")).toBeInTheDocument();
  });

  it("deactivates only after explicit confirmation", async () => {
    const user = mount();

    await user.click(
      await screen.findByRole("button", {
        name: "Deactivate Account",
      }),
    );

    expect(staffLifecycleService.setStatus).not.toHaveBeenCalled();

    await user.click(
      confirmation().getByRole("button", {
        name: "Confirm",
      }),
    );

    expect(
      await screen.findByText("Account change saved successfully."),
    ).toBeInTheDocument();

    expect(staffLifecycleService.setStatus).toHaveBeenCalledWith(
      "staff-1",
      false,
    );

    expect(
      await screen.findByRole("button", {
        name: "Activate Account",
      }),
    ).toBeInTheDocument();
  });

  it("cancels without sending a mutation", async () => {
    const user = mount();

    await user.click(
      await screen.findByRole("button", {
        name: "Deactivate Account",
      }),
    );

    await user.click(
      confirmation().getByRole("button", {
        name: "Cancel",
      }),
    );

    expect(staffLifecycleService.setStatus).not.toHaveBeenCalled();

    expect(
      screen.queryByRole("region", {
        name: "Confirm Account Change",
      }),
    ).not.toBeInTheDocument();
  });

  it("reactivates an inactive account", async () => {
    currentAccount = {
      ...currentAccount,
      is_active: false,
    };

    const user = mount();

    await user.click(
      await screen.findByRole("button", {
        name: "Activate Account",
      }),
    );

    await user.click(
      confirmation().getByRole("button", {
        name: "Confirm",
      }),
    );

    await screen.findByText("Account change saved successfully.");

    expect(staffLifecycleService.setStatus).toHaveBeenCalledWith(
      "staff-1",
      true,
    );
  });

  it("assigns a supported role after confirmation", async () => {
    const user = mount();

    await screen.findByRole("option", {
      name: "Pastor",
    });

    await user.selectOptions(
      screen.getByRole("combobox", {
        name: "Available Role",
      }),
      "PASTOR",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Assign Role",
      }),
    );

    expect(staffLifecycleService.changeRole).not.toHaveBeenCalled();

    await user.click(
      confirmation().getByRole("button", {
        name: "Confirm",
      }),
    );

    await screen.findByText("Account change saved successfully.");

    expect(staffLifecycleService.changeRole).toHaveBeenCalledWith(
      "staff-1",
      "PASTOR",
      "assign",
    );

    expect(
      await screen.findByRole("button", {
        name: "Revoke: Pastor",
      }),
    ).toBeInTheDocument();
  });

  it("revokes a role without removing remaining roles", async () => {
    currentAccount = {
      ...currentAccount,
      roles: ["ZONE_LEADER", "PASTOR"],
    };

    const user = mount();

    await user.click(
      await screen.findByRole("button", {
        name: "Revoke: Pastor",
      }),
    );

    await user.click(
      confirmation().getByRole("button", {
        name: "Confirm",
      }),
    );

    await screen.findByText("Account change saved successfully.");

    expect(staffLifecycleService.changeRole).toHaveBeenCalledWith(
      "staff-1",
      "PASTOR",
      "revoke",
    );

    expect(
      screen.queryByRole("button", {
        name: "Revoke: Pastor",
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Revoke: Zone Leader",
      }),
    ).toBeInTheDocument();
  });

  it("protects the final role of an active account", async () => {
    mount();

    expect(
      await screen.findByRole("button", {
        name: "Revoke: Zone Leader",
      }),
    ).toBeDisabled();
  });

  it("disables lifecycle controls for the current account", async () => {
    currentAccount = {
      ...currentAccount,
      roles: ["ADMINISTRATOR", "PASTOR"],
    };

    mount([ROLE_CODES.ADMINISTRATOR], "staff-1");

    expect(
      await screen.findByRole("button", {
        name: "Deactivate Account",
      }),
    ).toBeDisabled();

    expect(
      screen.getByRole("button", {
        name: "Revoke: Pastor",
      }),
    ).toBeDisabled();

    expect(
      screen.queryByRole("button", {
        name: "Assign Role",
      }),
    ).not.toBeInTheDocument();

    expect(staffManagementService.listRoles).not.toHaveBeenCalled();
  });

  it("handles mutation failure without claiming success", async () => {
    vi.mocked(staffLifecycleService.setStatus).mockRejectedValueOnce(
      new Error("Request failed"),
    );

    const user = mount();

    await user.click(
      await screen.findByRole("button", {
        name: "Deactivate Account",
      }),
    );

    await user.click(
      confirmation().getByRole("button", {
        name: "Confirm",
      }),
    );

    expect(await confirmation().findByRole("alert")).toBeInTheDocument();

    expect(
      screen.queryByText("Account change saved successfully."),
    ).not.toBeInTheDocument();
  });

  it.each([ROLE_CODES.PASTOR, ROLE_CODES.ZONE_LEADER])(
    "denies lifecycle access for %s",
    (role) => {
      mount([role]);

      expect(screen.getByRole("alert")).toHaveTextContent(
        "Administrator access is required.",
      );

      expect(staffManagementService.getStaff).not.toHaveBeenCalled();

      expect(staffLifecycleService.getRoleHistory).not.toHaveBeenCalled();

      expect(staffManagementService.listRoles).not.toHaveBeenCalled();

      expect(administrationService.getSummary).not.toHaveBeenCalled();
    },
  );

  it("renders Burmese lifecycle labels", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "my");

    mount();

    expect(
      await screen.findByRole("heading", {
        name: my.staffLifecycle.title,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: my.staffLifecycle.deactivate,
      }),
    ).toBeInTheDocument();
  });

  it("paginates role assignment history", async () => {
    vi.mocked(staffLifecycleService.getRoleHistory).mockResolvedValueOnce({
      count: 21,
      next: "next-page",
      previous: null,
      results: history,
    });

    const user = mount();

    await user.click(
      await screen.findByRole("button", {
        name: "Next",
      }),
    );

    await waitFor(() => {
      expect(staffLifecycleService.getRoleHistory).toHaveBeenLastCalledWith(
        "staff-1",
        2,
      );
    });

    expect(await screen.findByText("Page 2")).toBeInTheDocument();
  });
});
