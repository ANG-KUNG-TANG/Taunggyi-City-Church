import { renderEnglish as render } from "@/tests/support/renderEnglish";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ZoneLeaderAssignments } from "@/features/zones/components/ZoneLeaderAssignments";

const mocks = vi.hoisted(() => ({
  useZoneAssignments: vi.fn(),
  useEndZoneLeaderAssignment: vi.fn(),
  refetch: vi.fn(),
  mutate: vi.fn(),
}));

vi.mock("@/features/zones/hooks/useZoneAssignments", () => ({
  useZoneAssignments: mocks.useZoneAssignments,
  useEndZoneLeaderAssignment: mocks.useEndZoneLeaderAssignment,
}));

vi.mock("@/features/zones/components/ZoneLeaderAssignmentForm", () => ({
  ZoneLeaderAssignmentForm: ({
    zoneId,
    assignments,
  }: {
    zoneId: string;
    assignments: unknown[];
  }) => (
    <div data-testid="zone-leader-assignment-form">
      Assignment form for {zoneId}; {assignments.length} assignments
    </div>
  ),
}));

const activeAssignment = {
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

describe("ZoneLeaderAssignments", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.useZoneAssignments.mockReturnValue({
      data: [],
      isLoading: false,
      isSuccess: true,
      isError: false,
      error: null,
      refetch: mocks.refetch,
    });

    mocks.useEndZoneLeaderAssignment.mockReturnValue({
      mutate: mocks.mutate,
      isPending: false,
      variables: undefined,
      isError: false,
      error: null,
    });
  });

  it("renders the assignment form after history loads successfully", () => {
    mocks.useZoneAssignments.mockReturnValue({
      data: [activeAssignment],
      isLoading: false,
      isSuccess: true,
      isError: false,
      error: null,
      refetch: mocks.refetch,
    });

    render(
      <ZoneLeaderAssignments zoneId="zone-1" zoneName="North Zone" isActive />,
    );

    expect(screen.getByTestId("zone-leader-assignment-form")).toHaveTextContent(
      "Assignment form for zone-1; 1 assignments",
    );
  });

  it("does not render the assignment form while history is loading", () => {
    mocks.useZoneAssignments.mockReturnValue({
      data: undefined,
      isLoading: true,
      isSuccess: false,
      isError: false,
      error: null,
      refetch: mocks.refetch,
    });

    render(
      <ZoneLeaderAssignments zoneId="zone-1" zoneName="North Zone" isActive />,
    );

    expect(
      screen.queryByTestId("zone-leader-assignment-form"),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText(/Assignment history must be loaded successfully/),
    ).toBeInTheDocument();
  });

  it("does not render the assignment form when history loading fails", () => {
    mocks.useZoneAssignments.mockReturnValue({
      data: undefined,
      isLoading: false,
      isSuccess: false,
      isError: true,
      error: new Error("Unable to connect"),
      refetch: mocks.refetch,
    });

    render(
      <ZoneLeaderAssignments zoneId="zone-1" zoneName="North Zone" isActive />,
    );

    expect(
      screen.queryByTestId("zone-leader-assignment-form"),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });

  it("retries loading assignment history", () => {
    mocks.useZoneAssignments.mockReturnValue({
      data: undefined,
      isLoading: false,
      isSuccess: false,
      isError: true,
      error: new Error("Unable to connect"),
      refetch: mocks.refetch,
    });

    render(
      <ZoneLeaderAssignments zoneId="zone-1" zoneName="North Zone" isActive />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("hides the assignment form for an inactive zone", () => {
    render(
      <ZoneLeaderAssignments
        zoneId="zone-2"
        zoneName="South Zone"
        isActive={false}
      />,
    );

    expect(
      screen.queryByTestId("zone-leader-assignment-form"),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText(
        "This zone is inactive. New Zone Leader assignments cannot be created.",
      ),
    ).toBeInTheDocument();
  });

  it("displays assignment history", () => {
    mocks.useZoneAssignments.mockReturnValue({
      data: [activeAssignment],
      isLoading: false,
      isSuccess: true,
      isError: false,
      error: null,
      refetch: mocks.refetch,
    });

    render(
      <ZoneLeaderAssignments zoneId="zone-1" zoneName="North Zone" isActive />,
    );

    const table = screen.getByRole("table");
    expect(table).toHaveAccessibleName();
    expect(table.querySelectorAll("th[scope='col']")).toHaveLength(6);
    expect(screen.getByText("leader@example.com")).toBeInTheDocument();
    expect(screen.getByText("pastor@example.com")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("ends an assignment after confirmation", () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    mocks.useZoneAssignments.mockReturnValue({
      data: [activeAssignment],
      isLoading: false,
      isSuccess: true,
      isError: false,
      error: null,
      refetch: mocks.refetch,
    });

    render(
      <ZoneLeaderAssignments zoneId="zone-1" zoneName="North Zone" isActive />,
    );

    fireEvent.click(screen.getByRole("button", { name: "End assignment" }));

    expect(confirmSpy).toHaveBeenCalled();
    expect(mocks.mutate).toHaveBeenCalledWith({
      zoneId: "zone-1",
      assignmentId: "assignment-1",
    });

    confirmSpy.mockRestore();
  });

  it("does not end an assignment when confirmation is cancelled", () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);

    mocks.useZoneAssignments.mockReturnValue({
      data: [activeAssignment],
      isLoading: false,
      isSuccess: true,
      isError: false,
      error: null,
      refetch: mocks.refetch,
    });

    render(
      <ZoneLeaderAssignments zoneId="zone-1" zoneName="North Zone" isActive />,
    );

    fireEvent.click(screen.getByRole("button", { name: "End assignment" }));

    expect(mocks.mutate).not.toHaveBeenCalled();

    confirmSpy.mockRestore();
  });
});
