import { renderEnglish as render } from "@/tests/support/renderEnglish";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ZoneLeaderAssignmentForm } from "@/features/zones/components/ZoneLeaderAssignmentForm";

const mocks = vi.hoisted(() => ({
  useEligibleZoneLeaders: vi.fn(),
  useCreateZoneLeaderAssignment: vi.fn(),
  leadersQuery: {
    data: [] as {
      id: string;
      email: string;
      first_name: string;
      last_name: string;
    }[],
    isLoading: false,
    isError: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
  createMutation: {
    mutateAsync: vi.fn(),
    isPending: false,
    isError: false,
    error: null as Error | null,
  },
}));

vi.mock("@/features/zones/hooks/useZoneAssignments", () => ({
  useEligibleZoneLeaders: mocks.useEligibleZoneLeaders,
  useCreateZoneLeaderAssignment: mocks.useCreateZoneLeaderAssignment,
}));

const leaders = [
  {
    id: "leader-1",
    email: "leader@example.com",
    first_name: "John",
    last_name: "Smith",
  },
  {
    id: "leader-2",
    email: "leader2@example.com",
    first_name: "Jane",
    last_name: "Doe",
  },
];

const ongoingAssignment = {
  id: "assignment-1",
  zone: "zone-1",
  user: "leader-1",
  user_email: "leader@example.com",
  assigned_by: "pastor-1",
  assigned_by_email: "pastor@example.com",
  effective_from: "2000-01-01T09:00:00.000Z",
  effective_to: null,
  created_at: "2000-01-01T09:00:00.000Z",
};

const endedAssignment = {
  ...ongoingAssignment,
  effective_to: "2001-01-01T09:00:00.000Z",
};

describe("ZoneLeaderAssignmentForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.leadersQuery = {
      data: leaders,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    };

    mocks.createMutation = {
      mutateAsync: vi.fn().mockResolvedValue({ id: "assignment-1" }),
      isPending: false,
      isError: false,
      error: null,
    };

    mocks.useEligibleZoneLeaders.mockReturnValue(mocks.leadersQuery);
    mocks.useCreateZoneLeaderAssignment.mockReturnValue(mocks.createMutation);
  });

  it("renders eligible Zone Leaders", () => {
    render(<ZoneLeaderAssignmentForm zoneId="zone-1" assignments={[]} />);

    expect(
      screen.getByRole("combobox", { name: /Zone Leader/ }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("option", {
        name: "John Smith (leader@example.com)",
      }),
    ).toBeInTheDocument();
  });

  it("shows the loading state", () => {
    mocks.leadersQuery.data = [];
    mocks.leadersQuery.isLoading = true;

    render(<ZoneLeaderAssignmentForm zoneId="zone-1" assignments={[]} />);

    expect(
      screen.getByRole("option", {
        name: "Loading eligible leaders...",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Create assignment" }),
    ).toBeDisabled();
  });

  it("shows an empty state when no eligible leaders exist", () => {
    mocks.leadersQuery.data = [];

    render(<ZoneLeaderAssignmentForm zoneId="zone-1" assignments={[]} />);

    expect(
      screen.getByText(
        "No eligible Zone Leader accounts are currently available.",
      ),
    ).toBeInTheDocument();
  });

  it("retries when eligible Zone Leaders cannot be loaded", async () => {
    const user = userEvent.setup();
    const refetch = vi.fn();

    mocks.leadersQuery.data = [];
    mocks.leadersQuery.isError = true;
    mocks.leadersQuery.error = new Error("Unable to connect");
    mocks.leadersQuery.refetch = refetch;

    render(<ZoneLeaderAssignmentForm zoneId="zone-1" assignments={[]} />);

    await user.click(
      screen.getByRole("button", { name: "Retry loading leaders" }),
    );

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("requires a Zone Leader selection", async () => {
    const user = userEvent.setup();

    render(<ZoneLeaderAssignmentForm zoneId="zone-1" assignments={[]} />);

    await user.click(screen.getByRole("button", { name: "Create assignment" }));

    expect(
      await screen.findByText("Please select a Zone Leader."),
    ).toBeInTheDocument();

    expect(mocks.createMutation.mutateAsync).not.toHaveBeenCalled();
  });

  it("creates an assignment for the selected Zone Leader", async () => {
    const user = userEvent.setup();

    render(<ZoneLeaderAssignmentForm zoneId="zone-1" assignments={[]} />);

    await user.selectOptions(
      screen.getByRole("combobox", { name: /Zone Leader/ }),
      "leader-1",
    );

    await user.click(screen.getByRole("button", { name: "Create assignment" }));

    await waitFor(() => {
      expect(mocks.createMutation.mutateAsync).toHaveBeenCalledWith({
        zoneId: "zone-1",
        payload: {
          user_id: "leader-1",
        },
      });
    });
  });

  it("submits effective dates as ISO timestamps", async () => {
    const user = userEvent.setup();

    render(<ZoneLeaderAssignmentForm zoneId="zone-1" assignments={[]} />);

    await user.selectOptions(
      screen.getByRole("combobox", { name: /Zone Leader/ }),
      "leader-1",
    );

    fireEvent.change(screen.getByLabelText("Effective from"), {
      target: { value: "2026-12-10T09:00" },
    });

    fireEvent.change(screen.getByLabelText("Effective to"), {
      target: { value: "2026-12-20T17:00" },
    });

    await user.click(screen.getByRole("button", { name: "Create assignment" }));

    await waitFor(() => {
      expect(mocks.createMutation.mutateAsync).toHaveBeenCalledWith({
        zoneId: "zone-1",
        payload: {
          user_id: "leader-1",
          effective_from: new Date("2026-12-10T09:00").toISOString(),
          effective_to: new Date("2026-12-20T17:00").toISOString(),
        },
      });
    });
  });

  it("rejects an end date earlier than the start date", async () => {
    const user = userEvent.setup();

    render(<ZoneLeaderAssignmentForm zoneId="zone-1" assignments={[]} />);

    await user.selectOptions(
      screen.getByRole("combobox", { name: /Zone Leader/ }),
      "leader-1",
    );

    fireEvent.change(screen.getByLabelText("Effective from"), {
      target: { value: "2026-12-20T09:00" },
    });

    fireEvent.change(screen.getByLabelText("Effective to"), {
      target: { value: "2026-12-10T09:00" },
    });

    await user.click(screen.getByRole("button", { name: "Create assignment" }));

    expect(
      await screen.findByText(
        "The end date must be later than the start date.",
      ),
    ).toBeInTheDocument();

    expect(mocks.createMutation.mutateAsync).not.toHaveBeenCalled();
  });

  it("excludes a leader with an ongoing assignment", () => {
    render(
      <ZoneLeaderAssignmentForm
        zoneId="zone-1"
        assignments={[ongoingAssignment]}
      />,
    );

    expect(
      screen.queryByRole("option", {
        name: "John Smith (leader@example.com)",
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("option", {
        name: "Jane Doe (leader2@example.com)",
      }),
    ).toBeInTheDocument();
  });

  it("allows a leader whose previous assignment has ended", () => {
    render(
      <ZoneLeaderAssignmentForm
        zoneId="zone-1"
        assignments={[endedAssignment]}
      />,
    );

    expect(
      screen.getByRole("option", {
        name: "John Smith (leader@example.com)",
      }),
    ).toBeInTheDocument();
  });

  it("allows an assignment beginning exactly when the previous one ends", () => {
    const proposedStart = "2099-01-01T09:00";
    const previousEnd = new Date(proposedStart).toISOString();

    const previousAssignment = {
      ...ongoingAssignment,
      effective_from: "2098-01-01T09:00:00.000Z",
      effective_to: previousEnd,
    };

    render(
      <ZoneLeaderAssignmentForm
        zoneId="zone-1"
        assignments={[previousAssignment]}
      />,
    );

    fireEvent.change(screen.getByLabelText("Effective from"), {
      target: { value: proposedStart },
    });

    expect(
      screen.getByRole("option", {
        name: "John Smith (leader@example.com)",
      }),
    ).toBeInTheDocument();
  });

  it("displays an error when the end date is earlier than the start date", async () => {
    const user = userEvent.setup();

    render(<ZoneLeaderAssignmentForm zoneId="zone-1" assignments={[]} />);

    await user.selectOptions(
      screen.getByRole("combobox", { name: /Zone Leader/ }),
      "leader-1",
    );

    fireEvent.change(screen.getByLabelText("Effective from"), {
      target: { value: "2026-12-20T09:00" },
    });

    fireEvent.change(screen.getByLabelText("Effective to"), {
      target: { value: "2026-12-10T09:00" },
    });

    expect(
      await screen.findByText(
        "The end date must be later than the start date.",
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Create assignment" }),
    ).toBeDisabled();

    expect(mocks.createMutation.mutateAsync).not.toHaveBeenCalled();
  });
});
