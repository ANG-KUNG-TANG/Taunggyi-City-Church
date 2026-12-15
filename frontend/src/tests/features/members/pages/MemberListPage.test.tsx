import { renderEnglish as render } from "@/tests/support/renderEnglish";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import { MemberListPage } from "@/features/members/pages/MemberListPage";
import { beforeEach, describe, vi, it, expect } from "vitest";

const mocks = vi.hoisted(() => ({
  useMembers: vi.fn(),
  useZones: vi.fn(),
  membersQuery: {
    data: null as {
      count: number;
      next: string | null;
      previous: string | null;
      results: {
        id: string;
        full_name: string;
        phone: string;
        zone: string;
        zone_name: string;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      }[];
    } | null,
    isLoading: false,
    isFetching: false,
    isError: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
  zonesQuery: {
    data: [] as {
      id: string;
      name: string;
      is_active: boolean;
    }[],
    isLoading: false,
    isError: false,
  },
}));

vi.mock("@/features/members/hooks/useMembers", () => ({
  useMembers: mocks.useMembers,
}));

vi.mock("@/features/members/hooks/useZones", () => ({
  useZones: mocks.useZones,
}));

vi.mock("@/features/members/components/CreateMemberForm", () => ({
  CreateMemberForm: ({
    onCancel,
    onCreated,
  }: {
    onCancel: () => void;
    onCreated: () => void;
  }) => (
    <div>
      <p>Create member form</p>
      <button onClick={onCreated}>Simulate member creation</button>
      <button onClick={onCancel}>Cancel creation</button>
    </div>
  ),
}));

const members = [
  {
    id: "member-1",
    full_name: "John Smith",
    phone: "09123456789",
    zone: "zone-1",
    zone_name: "North Zone",
    is_active: true,
    created_at: "2026-01-15T10:00:00Z",
    updated_at: "2026-01-15T10:00:00Z",
  },
  {
    id: "member-2",
    full_name: "Mary Johnson",
    phone: "09987654321",
    zone: "zone-2",
    zone_name: "South Zone",
    is_active: false,
    created_at: "2026-02-15T10:00:00Z",
    updated_at: "2026-02-15T10:00:00Z",
  },
];

const zones = [
  { id: "zone-1", name: "North Zone", is_active: true },
  { id: "zone-2", name: "South Zone", is_active: true },
  { id: "zone-3", name: "Inactive Zone", is_active: false },
];

function renderPage() {
  return render(
    <MemoryRouter>
      <MemberListPage />
    </MemoryRouter>,
  );
}

describe("MemberListPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.membersQuery = {
      data: {
        count: 2,
        next: null,
        previous: null,
        results: members,
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    };

    mocks.zonesQuery = {
      data: zones,
      isLoading: false,
      isError: false,
    };

    mocks.useMembers.mockImplementation(() => mocks.membersQuery);
    mocks.useZones.mockImplementation(() => mocks.zonesQuery);
  });

  it("renders the member directory and member records", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { name: "Members" }),
    ).toBeInTheDocument();

    expect(screen.getByText("2 members found")).toBeInTheDocument();
    expect(screen.getByText("John Smith")).toBeInTheDocument();
    expect(screen.getByText("Mary Johnson")).toBeInTheDocument();

    expect(screen.getAllByText("North Zone")).toHaveLength(2);
    expect(screen.getAllByText("South Zone")).toHaveLength(2);

    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Inactive")).toBeInTheDocument();
  });

  it("retains all five accessible spreadsheet columns", () => {
    renderPage();
    const table = screen.getByRole("table", { name: "Member directory" });
    expect(table.querySelectorAll("th[scope='col']")).toHaveLength(5);
    expect(screen.getByText("09123456789")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "John Smith" })).toHaveAttribute(
      "href",
      "/members/member-1",
    );
  });

  it("displays only active zones in the zone filter", () => {
    renderPage();

    const zoneFilter = screen.getByRole("combobox", {
      name: "Filter by zone",
    });

    expect(
      screen.getByRole("option", { name: "North Zone" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("option", { name: "South Zone" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("option", { name: "Inactive Zone" }),
    ).not.toBeInTheDocument();

    expect(zoneFilter).toHaveValue("");
  });

  it("passes the selected zone to the member query", async () => {
    const user = userEvent.setup();

    renderPage();

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter by zone" }),
      "zone-2",
    );

    expect(mocks.useMembers).toHaveBeenLastCalledWith({
      search: undefined,
      zone_id: "zone-2",
      page: 1,
      page_size: 20,
    });
  });

  it("debounces member search before updating the query", async () => {
    const user = userEvent.setup();

    renderPage();

    await user.type(
      screen.getByRole("textbox", { name: "Search members" }),
      "John",
    );

    expect(mocks.useMembers).toHaveBeenLastCalledWith({
      search: undefined,
      zone_id: undefined,
      page: 1,
      page_size: 20,
    });

    await waitFor(
      () => {
        expect(mocks.useMembers).toHaveBeenLastCalledWith({
          search: "John",
          zone_id: undefined,
          page: 1,
          page_size: 20,
        });
      },
      { timeout: 1500 },
    );
  });

  it("navigates to the selected member detail page", () => {
    renderPage();

    expect(screen.getByRole("link", { name: "John Smith" })).toHaveAttribute(
      "href",
      "/members/member-1",
    );
  });

  it("opens and closes the create member form", async () => {
    const user = userEvent.setup();

    renderPage();

    await user.click(screen.getByRole("button", { name: "Add member" }));

    expect(screen.getByText("Create member form")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Close form" }));

    expect(screen.queryByText("Create member form")).not.toBeInTheDocument();
  });

  it("resets search and zone filters after member creation", async () => {
    const user = userEvent.setup();

    renderPage();

    await user.type(
      screen.getByRole("textbox", { name: "Search members" }),
      "Mary",
    );

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter by zone" }),
      "zone-2",
    );

    await user.click(screen.getByRole("button", { name: "Add member" }));

    await user.click(
      screen.getByRole("button", { name: "Simulate member creation" }),
    );

    expect(screen.getByRole("textbox", { name: "Search members" })).toHaveValue(
      "",
    );

    expect(
      screen.getByRole("combobox", { name: "Filter by zone" }),
    ).toHaveValue("");

    expect(screen.queryByText("Create member form")).not.toBeInTheDocument();
  });

  it("shows the loading state", () => {
    mocks.membersQuery.isLoading = true;
    mocks.membersQuery.data = null;

    renderPage();

    expect(screen.getByText("Loading members")).toBeInTheDocument();
  });

  it("shows the empty state when there are no members", () => {
    mocks.membersQuery.data = {
      count: 0,
      next: null,
      previous: null,
      results: [],
    };

    renderPage();

    expect(screen.getByText("No members found")).toBeInTheDocument();
  });

  it("shows an error message and retries the member query", async () => {
    const user = userEvent.setup();

    mocks.membersQuery.isError = true;
    mocks.membersQuery.error = new Error("Network unavailable");

    renderPage();

    expect(screen.getByText("Unable to load members.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(mocks.membersQuery.refetch).toHaveBeenCalledTimes(1);
  });

  it("supports pagination", async () => {
    const user = userEvent.setup();

    mocks.membersQuery.data = {
      count: 45,
      next: "http://example.com?page=2",
      previous: null,
      results: members,
    };

    renderPage();

    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(mocks.useMembers).toHaveBeenLastCalledWith({
      search: undefined,
      zone_id: undefined,
      page: 2,
      page_size: 20,
    });
  });
});
