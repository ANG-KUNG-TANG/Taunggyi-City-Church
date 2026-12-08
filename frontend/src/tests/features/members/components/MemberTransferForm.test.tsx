import { renderEnglish as render } from "@/tests/support/renderEnglish";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { MemberTransferForm } from "@/features/members/components/MemberTransferForm";
import type { MemberDetail } from "@/features/members/types/member.types";

const mocks = vi.hoisted(() => ({
  transferMutation: {
    mutateAsync: vi.fn(),
    isPending: false,
    isError: false,
    error: null as Error | null,
  },
  zonesQuery: {
    data: [] as {
      id: string;
      name: string;
      is_active: boolean;
    }[],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
}));

vi.mock("@/features/members/hooks/useMembers", () => ({
  useTransferMember: () => mocks.transferMutation,
}));

vi.mock("@/features/members/hooks/useZones", () => ({
  useZones: () => mocks.zonesQuery,
}));

const member: MemberDetail = {
  id: "member-123",
  zone: "zone-1",
  zone_name: "North Zone",
  full_name: "John Smith",
  phone: "09123456789",
  is_active: true,
  created_at: "2026-01-01T10:00:00Z",
  updated_at: "2026-01-02T10:00:00Z",
  address: "Taunggyi",
  notes: "Test member",
  version: 7,
  created_by: null,
  created_by_email: null,
  updated_by: null,
  updated_by_email: null,
};

const zones = [
  { id: "zone-1", name: "North Zone", is_active: true },
  { id: "zone-2", name: "South Zone", is_active: true },
  { id: "zone-3", name: "East Zone", is_active: true },
  { id: "zone-4", name: "Inactive Zone", is_active: false },
];

function renderForm() {
  const props = {
    member,
    onCancel: vi.fn(),
    onTransferred: vi.fn(),
    onReload: vi.fn().mockResolvedValue(undefined),
  };

  render(<MemberTransferForm {...props} />);

  return props;
}

describe("MemberTransferForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.transferMutation = {
      mutateAsync: vi.fn().mockResolvedValue(undefined),
      isPending: false,
      isError: false,
      error: null,
    };

    mocks.zonesQuery = {
      data: zones,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
  });

  it("displays only active zones excluding the member's current zone", () => {
    renderForm();

    const destination = screen.getByRole("combobox", {
      name: /destination zone/i,
    });

    expect(destination).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "South Zone" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "East Zone" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("option", { name: "North Zone" }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("option", { name: "Inactive Zone" }),
    ).not.toBeInTheDocument();
  });

  it("disables the review action when no other active zones exist", () => {
    mocks.zonesQuery.data = [
      { id: "zone-1", name: "North Zone", is_active: true },
      { id: "zone-4", name: "Inactive Zone", is_active: false },
    ];

    renderForm();

    expect(
      screen.getByText("No other active zones are currently available."),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Review transfer" }),
    ).toBeDisabled();
  });

  it("validates the destination zone and transfer reason", async () => {
    const user = userEvent.setup();

    renderForm();

    await user.click(screen.getByRole("button", { name: "Review transfer" }));

    expect(
      await screen.findByText("Please select a destination zone."),
    ).toBeInTheDocument();

    await user.type(
      screen.getByRole("textbox", { name: /reason for transfer/i }),
      "   ",
    );

    await user.click(screen.getByRole("button", { name: "Review transfer" }));

    expect(
      await screen.findByText("A transfer reason is required."),
    ).toBeInTheDocument();

    expect(mocks.transferMutation.mutateAsync).not.toHaveBeenCalled();
  });

  it("displays a review summary before confirming the transfer", async () => {
    const user = userEvent.setup();

    renderForm();

    await user.selectOptions(
      screen.getByRole("combobox", { name: /destination zone/i }),
      "zone-2",
    );

    await user.type(
      screen.getByRole("textbox", { name: /reason for transfer/i }),
      "  Family relocation  ",
    );

    await user.click(screen.getByRole("button", { name: "Review transfer" }));

    expect(
      await screen.findByRole("heading", {
        name: "Confirm member transfer",
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("John Smith")).toBeInTheDocument();
    expect(screen.getByText("North Zone")).toBeInTheDocument();
    expect(screen.getByText("South Zone")).toBeInTheDocument();
    expect(screen.getByText("Family relocation")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();

    expect(mocks.transferMutation.mutateAsync).not.toHaveBeenCalled();
  });

  it("returns to the form when Back to form is selected", async () => {
    const user = userEvent.setup();

    renderForm();

    await user.selectOptions(
      screen.getByRole("combobox", { name: /destination zone/i }),
      "zone-2",
    );

    await user.type(
      screen.getByRole("textbox", { name: /reason for transfer/i }),
      "Family relocation",
    );

    await user.click(screen.getByRole("button", { name: "Review transfer" }));

    await user.click(screen.getByRole("button", { name: "Back to form" }));

    expect(
      screen.getByRole("combobox", { name: /destination zone/i }),
    ).toHaveValue("zone-2");

    expect(
      screen.getByRole("textbox", { name: /reason for transfer/i }),
    ).toHaveValue("Family relocation");
  });

  it("submits the correct payload after confirmation", async () => {
    const user = userEvent.setup();
    const props = renderForm();

    await user.selectOptions(
      screen.getByRole("combobox", { name: /destination zone/i }),
      "zone-2",
    );

    await user.type(
      screen.getByRole("textbox", { name: /reason for transfer/i }),
      "Family relocation",
    );

    await user.click(screen.getByRole("button", { name: "Review transfer" }));

    await user.click(
      await screen.findByRole("button", { name: "Confirm transfer" }),
    );

    await waitFor(() => {
      expect(mocks.transferMutation.mutateAsync).toHaveBeenCalledWith({
        id: "member-123",
        payload: {
          destination_zone_id: "zone-2",
          reason: "Family relocation",
          expected_version: 7,
        },
      });
    });

    expect(props.onTransferred).toHaveBeenCalledTimes(1);
  });

  it("calls onCancel when the user cancels the transfer", async () => {
    const user = userEvent.setup();
    const props = renderForm();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(mocks.transferMutation.mutateAsync).not.toHaveBeenCalled();
  });

  it("handles a version conflict and requests the latest member information", async () => {
    const user = userEvent.setup();
    const props = renderForm();

    const conflictError = Object.assign(new Error("Version conflict"), {
      isAxiosError: true,
      response: { status: 409 },
    });

    mocks.transferMutation.mutateAsync.mockRejectedValueOnce(conflictError);

    await user.selectOptions(
      screen.getByRole("combobox", { name: /destination zone/i }),
      "zone-2",
    );

    await user.type(
      screen.getByRole("textbox", { name: /reason for transfer/i }),
      "Family relocation",
    );

    await user.click(screen.getByRole("button", { name: "Review transfer" }));

    await user.click(
      await screen.findByRole("button", { name: "Confirm transfer" }),
    );

    expect(
      await screen.findByText("This member has been modified by another user."),
    ).toBeInTheDocument();

    expect(props.onTransferred).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole("button", {
        name: "Reload latest information",
      }),
    );

    await waitFor(() => {
      expect(props.onReload).toHaveBeenCalledTimes(1);
    });
  });
});
