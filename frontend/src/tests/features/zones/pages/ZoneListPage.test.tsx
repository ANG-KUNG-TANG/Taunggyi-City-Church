import { renderEnglish as render } from "@/tests/support/renderEnglish";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ZoneListPage } from "@/features/zones/pages/ZoneListPage";

const mocks = vi.hoisted(() => ({
  useZones: vi.fn(),
  zonesQuery: {
    data: null as
      | {
          id: string;
          name: string;
          description: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        }[]
      | null,
    isLoading: false,
    isError: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
  useDeactivateZone: vi.fn(),
  deactivateMutation: {
    mutate: vi.fn(),
    isPending: false,
    variables: undefined as string | undefined,
    isError: false,
    error: null as Error | null,
  },
}));

vi.mock("@/features/members/hooks/useZones", () => ({
  useZones: mocks.useZones,
}));

vi.mock("@/features/zones/hooks/useZoneMutations", () => ({
  useDeactivateZone: mocks.useDeactivateZone,
}));

vi.mock("@/features/zones/components/ZoneForm", () => ({
  ZoneForm: ({
    zone,
    onCancel,
    onSaved,
  }: {
    zone?: { name: string };
    onCancel: () => void;
    onSaved: () => void;
  }) => (
    <div data-testid="zone-form">
      <p>{zone ? `Editing ${zone.name}` : "Creating zone"}</p>
      <button onClick={onSaved}>Save zone</button>
      <button onClick={onCancel}>Cancel</button>
    </div>
  ),
}));

const zones = [
  {
    id: "zone-1",
    name: "North Zone",
    description: "Northern church community",
    is_active: true,
    created_at: "2026-01-15T10:00:00Z",
    updated_at: "2026-02-15T10:00:00Z",
  },
  {
    id: "zone-2",
    name: "South Zone",
    description: "Southern church community",
    is_active: false,
    created_at: "2026-01-20T10:00:00Z",
    updated_at: "2026-02-20T10:00:00Z",
  },
];

describe("ZoneListPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.zonesQuery = {
      data: zones,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    };

    mocks.deactivateMutation = {
      mutate: vi.fn(),
      isPending: false,
      variables: undefined,
      isError: false,
      error: null,
    };

    mocks.useDeactivateZone.mockReturnValue(mocks.deactivateMutation);

    mocks.useZones.mockImplementation(() => mocks.zonesQuery);
  });

  it("renders the zone directory and zone records", () => {
    render(<ZoneListPage />);

    expect(screen.getByRole("heading", { name: "Zones" })).toBeInTheDocument();

    expect(screen.getByText("2 zones found")).toBeInTheDocument();

    expect(screen.getByText("North Zone")).toBeInTheDocument();
    expect(screen.getByText("South Zone")).toBeInTheDocument();

    expect(screen.getByText("Northern church community")).toBeInTheDocument();

    expect(screen.getByText("Southern church community")).toBeInTheDocument();
  });

  it("retains five sheet columns and accessible leader controls", () => {
    render(<ZoneListPage />);
    const table = screen.getByRole("table");
    expect(table).toHaveAccessibleName();
    expect(within(table).getAllByRole("columnheader")).toHaveLength(5);
    const northZoneRow = screen.getByRole("row", { name: /North Zone/ });
    expect(northZoneRow.querySelector("button[aria-expanded]")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("displays active and inactive zone statuses", () => {
    render(<ZoneListPage />);

    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Inactive")).toBeInTheDocument();
  });

  it("shows the loading state", () => {
    mocks.zonesQuery.data = null;
    mocks.zonesQuery.isLoading = true;

    render(<ZoneListPage />);

    expect(screen.getByText("Loading zones")).toBeInTheDocument();
  });

  it("shows the empty state when there are no zones", () => {
    mocks.zonesQuery.data = [];

    render(<ZoneListPage />);

    expect(screen.getByText("No zones found")).toBeInTheDocument();

    expect(
      screen.getByText("There are currently no registered church zones."),
    ).toBeInTheDocument();
  });

  it("shows an error message and retries the zone query", async () => {
    const user = userEvent.setup();
    const refetch = vi.fn();

    mocks.zonesQuery.data = null;
    mocks.zonesQuery.isError = true;
    mocks.zonesQuery.error = new Error("Unable to connect");
    mocks.zonesQuery.refetch = refetch;

    render(<ZoneListPage />);

    expect(screen.getByRole("alert")).toHaveTextContent("Unable to load zones");

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("displays a fallback when a zone has no description", () => {
    mocks.zonesQuery.data = [
      {
        ...zones[0],
        description: "",
      },
    ];

    render(<ZoneListPage />);

    expect(screen.getByText("North Zone")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("opens the create zone form", async () => {
    const user = userEvent.setup();

    render(<ZoneListPage />);

    await user.click(screen.getByRole("button", { name: "Create zone" }));

    expect(screen.getByTestId("zone-form")).toBeInTheDocument();
    expect(screen.getByText("Creating zone")).toBeInTheDocument();
  });

  it("opens the edit form with the selected zone", async () => {
    const user = userEvent.setup();

    render(<ZoneListPage />);

    const northZoneRow = screen.getByRole("row", {
      name: /North Zone/,
    });

    await user.click(
      within(northZoneRow).getByRole("button", { name: "Edit" }),
    );

    expect(screen.getByTestId("zone-form")).toBeInTheDocument();
    expect(screen.getByText("Editing North Zone")).toBeInTheDocument();
  });

  it("deactivates an active zone after confirmation", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<ZoneListPage />);

    const northZoneRow = screen.getByRole("row", {
      name: /North Zone/,
    });

    await user.click(
      within(northZoneRow).getByRole("button", { name: "Deactivate" }),
    );

    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining("North Zone"),
    );

    expect(mocks.deactivateMutation.mutate).toHaveBeenCalledWith("zone-1");

    confirmSpy.mockRestore();
  });
});
