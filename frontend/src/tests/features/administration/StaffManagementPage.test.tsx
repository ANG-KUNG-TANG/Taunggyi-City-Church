import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { MemoryRouter } from "react-router-dom";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext } from "@/auth/AuthContext";
import { ROLE_CODES } from "@/auth/auth.types";

import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY } from "@/i18n/config";
import { my } from "@/i18n/locales/my";

import { StaffManagementPage } from "@/features/administration/pages/StaffManagementPage";

import { administrationService } from "@/features/administration/services/administrationService";

import { staffManagementService } from "@/features/administration/services/staffManagementService";

import type {
  StaffAccount,
  StaffRole,
} from "@/features/administration/types/staffManagement.types";

const account: StaffAccount = {
  id: "staff-1",
  email: "leader@example.com",
  first_name: "Church",
  last_name: "Leader",
  is_active: true,
  preferred_language: "en",
  created_at: "2026-12-01T08:00:00Z",
  roles: [ROLE_CODES.ZONE_LEADER],
};

const roles: StaffRole[] = [
  {
    id: "role-1",
    code: ROLE_CODES.ZONE_LEADER,
    name: "Zone Leader",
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
    code: ROLE_CODES.ADMINISTRATOR,
    name: "Administrator",
    description: null,
    is_system_role: true,
  },
];

function mount(userRoles: string[] = [ROLE_CODES.ADMINISTRATOR]) {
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
          id: "administrator-test",
          email: "admin@example.com",
          roles: userRoles,
        },
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <MemoryRouter>
            <StaffManagementPage />
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>
    </AuthContext.Provider>,
  );

  return userEvent.setup();
}

beforeEach(() => {
  localStorage.clear();

  vi.spyOn(administrationService, "getSummary").mockResolvedValue({
    staff: {
      total: 3,
      active: 2,
      inactive: 1,
    },
    roles: [
      ROLE_CODES.ZONE_LEADER,
      ROLE_CODES.PASTOR,
      ROLE_CODES.ADMINISTRATOR,
    ],
    audit_events: 10,
    system: {
      application: "Taunggyi City Church",
      api_version: "v1",
      timezone: "UTC",
      server_time: "2026-12-07T05:00:00Z",
      database_engine: "postgresql",
    },
  });

  vi.spyOn(staffManagementService, "listStaff").mockResolvedValue({
    count: 1,
    next: null,
    previous: null,
    results: [account],
  });

  vi.spyOn(staffManagementService, "listRoles").mockResolvedValue(roles);

  vi.spyOn(staffManagementService, "createStaff").mockResolvedValue({
    ...account,
    id: "staff-2",
    email: "new@example.com",
    first_name: "New",
    last_name: "Staff",
  });

  vi.spyOn(staffManagementService, "updateStaff").mockResolvedValue({
    ...account,
    first_name: "Updated",
  });
});

afterEach(() => {
  cleanup();

  vi.restoreAllMocks();

  localStorage.clear();

  document.documentElement.lang = "en";
});

describe("Staff account management", () => {
  it("renders the directory and current role labels", async () => {
    mount();

    expect(
      screen.getByRole("heading", {
        name: "Staff Account Management",
      }),
    ).toBeInTheDocument();

    const directory = screen.getByRole("region", {
      name: "Staff Directory",
    });

    expect(
      await within(directory).findByText("leader@example.com"),
    ).toBeInTheDocument();

    expect(within(directory).getByText("Zone Leader")).toBeInTheDocument();

    expect(within(directory).getByText("Church Leader")).toBeInTheDocument();

    expect(staffManagementService.listStaff).toHaveBeenCalledWith({
      page: 1,
      search: "",
      status: "all",
    });
  });

  it("exposes a named staff table with all directory columns", async () => {
    mount();
    const table = await screen.findByRole("table", { name: "Staff Directory" });
    expect(within(table).getAllByRole("columnheader")).toHaveLength(6);
    expect(within(table).getByText("leader@example.com")).toBeInTheDocument();
    expect(within(table).getByText("Zone Leader")).toBeInTheDocument();
  });

  it("applies search and status filters", async () => {
    const user = mount();

    await screen.findByText("leader@example.com");

    await user.type(screen.getByLabelText("Search staff"), "leader");

    await user.selectOptions(screen.getByLabelText("Status"), "active");

    await user.click(
      screen.getByRole("button", {
        name: "Apply Filters",
      }),
    );

    await waitFor(() => {
      expect(staffManagementService.listStaff).toHaveBeenLastCalledWith({
        page: 1,
        search: "leader",
        status: "active",
      });
    });
  });

  it("creates a staff account with initial roles", async () => {
    const user = mount();

    await user.click(
      screen.getByRole("button", {
        name: "Create Staff Account",
      }),
    );

    await user.type(screen.getByLabelText("First Name"), "New");

    await user.type(screen.getByLabelText("Last Name"), "Staff");

    await user.type(screen.getByLabelText("Email Address"), "new@example.com");

    await user.type(
      screen.getByLabelText("Initial Password"),
      "Initial-Testing!4826",
    );

    await user.click(
      await screen.findByRole("checkbox", {
        name: "Zone Leader",
      }),
    );

    await user.click(
      screen.getByRole("button", {
        name: "Create Account",
      }),
    );

    expect(
      await screen.findByText("Staff account created successfully."),
    ).toBeInTheDocument();

    expect(staffManagementService.createStaff).toHaveBeenCalledWith({
      email: "new@example.com",
      first_name: "New",
      last_name: "Staff",
      password: "Initial-Testing!4826",
      roles: [ROLE_CODES.ZONE_LEADER],
    });

    expect(screen.queryByLabelText("Initial Password")).not.toBeInTheDocument();
  });

  it("requires at least one initial role", async () => {
    const user = mount();

    await user.click(
      screen.getByRole("button", {
        name: "Create Staff Account",
      }),
    );

    await user.type(screen.getByLabelText("Email Address"), "new@example.com");

    await user.type(
      screen.getByLabelText("Initial Password"),
      "Initial-Testing!4826",
    );

    await screen.findByRole("checkbox", {
      name: "Zone Leader",
    });

    await user.click(
      screen.getByRole("button", {
        name: "Create Account",
      }),
    );

    expect(screen.getByText("Select at least one role.")).toBeInTheDocument();

    expect(staffManagementService.createStaff).not.toHaveBeenCalled();
  });

  it("updates names without sending protected fields", async () => {
    const user = mount();

    await user.click(
      await screen.findByRole("button", {
        name: "Edit: leader@example.com",
      }),
    );

    expect(screen.getByLabelText("Email Address")).toHaveAttribute("readonly");

    expect(screen.queryByLabelText("Initial Password")).not.toBeInTheDocument();

    const firstName = screen.getByLabelText("First Name");

    await user.clear(firstName);
    await user.type(firstName, "Updated");

    await user.click(
      screen.getByRole("button", {
        name: "Save Changes",
      }),
    );

    expect(
      await screen.findByText("Staff account updated successfully."),
    ).toBeInTheDocument();

    expect(staffManagementService.updateStaff).toHaveBeenCalledWith("staff-1", {
      first_name: "Updated",
      last_name: "Leader",
    });
  });

  it("supports pagination", async () => {
    vi.mocked(staffManagementService.listStaff)
      .mockResolvedValueOnce({
        count: 21,
        next: "next-page",
        previous: null,
        results: [account],
      })
      .mockResolvedValueOnce({
        count: 21,
        next: null,
        previous: "previous-page",
        results: [account],
      });

    const user = mount();

    await user.click(
      await screen.findByRole("button", {
        name: "Next",
      }),
    );

    await waitFor(() => {
      expect(staffManagementService.listStaff).toHaveBeenLastCalledWith({
        page: 2,
        search: "",
        status: "all",
      });
    });

    expect(await screen.findByText("Page 2")).toBeInTheDocument();
  });

  it("handles directory request errors and retry", async () => {
    vi.mocked(staffManagementService.listStaff).mockRejectedValueOnce(
      new Error("Network failure"),
    );

    const user = mount();

    expect(
      await screen.findByText("Unable to load staff accounts."),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "Try again",
      }),
    );

    expect(await screen.findByText("leader@example.com")).toBeInTheDocument();
  });

  it.each([ROLE_CODES.PASTOR, ROLE_CODES.ZONE_LEADER, "UNKNOWN_ROLE"])(
    "prevents staff API access for %s",
    (role) => {
      mount([role]);

      expect(screen.getByRole("alert")).toHaveTextContent(
        "Staff account management requires Administrator access.",
      );

      expect(staffManagementService.listStaff).not.toHaveBeenCalled();

      expect(administrationService.getSummary).not.toHaveBeenCalled();

      expect(staffManagementService.listRoles).not.toHaveBeenCalled();
    },
  );

  it("renders Burmese staff management labels", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "my");

    mount();

    expect(
      await screen.findByRole("heading", {
        name: my.staffManagement.title,
      }),
    ).toBeInTheDocument();

    expect(await screen.findByText("leader@example.com")).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: my.staffManagement.createStaff,
      }),
    ).toBeInTheDocument();
  });
});
