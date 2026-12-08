import { renderEnglish as render } from "@/tests/support/renderEnglish";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { CreateMemberForm } from "@/features/members/components/CreateMemberForm";

const mocks = vi.hoisted(() => ({
  useCreateMember: vi.fn(),
  useZones: vi.fn(),
  mutateAsync: vi.fn(),
}));

vi.mock("@/features/members/hooks/useMembers", () => ({
  useCreateMember: mocks.useCreateMember,
}));

vi.mock("@/features/members/hooks/useZones", () => ({
  useZones: mocks.useZones,
}));

const zones = [
  {
    id: "zone-1",
    name: "North Zone",
    is_active: true,
    description: "",
    created_at: "",
    updated_at: "",
  },
  {
    id: "zone-2",
    name: "South Zone",
    is_active: true,
    description: "",
    created_at: "",
    updated_at: "",
  },
  {
    id: "zone-3",
    name: "Inactive Zone",
    is_active: false,
    description: "",
    created_at: "",
    updated_at: "",
  },
];

describe("CreateMemberForm", () => {
  const onCancel = vi.fn();
  const onCreated = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    mocks.mutateAsync.mockResolvedValue({});

    mocks.useCreateMember.mockReturnValue({
      mutateAsync: mocks.mutateAsync,
      isPending: false,
      isError: false,
      error: null,
    });

    mocks.useZones.mockReturnValue({
      data: zones,
      isLoading: false,
      isError: false,
    });
  });

  it("renders the registration form and available active zones", () => {
    render(<CreateMemberForm onCancel={onCancel} onCreated={onCreated} />);

    expect(
      screen.getByRole("heading", { name: "Register a new member" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("option", { name: "North Zone" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("option", { name: "South Zone" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("option", { name: "Inactive Zone" }),
    ).not.toBeInTheDocument();
  });

  it("displays validation errors when required fields are invalid", async () => {
    const user = userEvent.setup();

    render(<CreateMemberForm onCancel={onCancel} onCreated={onCreated} />);

    await user.type(screen.getByPlaceholderText("Enter full name"), " ");

    await user.click(screen.getByRole("button", { name: "Register member" }));

    expect(
      await screen.findByText("Please select a zone."),
    ).toBeInTheDocument();

    expect(screen.getByText("Full name is required.")).toBeInTheDocument();

    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("submits valid member information and calls onCreated", async () => {
    const user = userEvent.setup();

    render(<CreateMemberForm onCancel={onCancel} onCreated={onCreated} />);

    await user.selectOptions(
      screen.getByRole("combobox", { name: /zone/i }),
      "zone-1",
    );

    await user.type(
      screen.getByPlaceholderText("Enter full name"),
      "John Smith",
    );

    await user.type(screen.getByLabelText("Phone number"), "09123456789");

    await user.type(screen.getByLabelText("Address"), "Taunggyi, Myanmar");

    await user.type(
      screen.getByLabelText("Additional notes"),
      "Regular Sunday attendee",
    );

    await user.click(screen.getByRole("button", { name: "Register member" }));

    await waitFor(() => {
      expect(mocks.mutateAsync).toHaveBeenCalledWith({
        zone_id: "zone-1",
        full_name: "John Smith",
        phone: "09123456789",
        address: "Taunggyi, Myanmar",
        notes: "Regular Sunday attendee",
      });
    });

    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("does not allow registration when no active zones are available", () => {
    mocks.useZones.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
    });

    render(<CreateMemberForm onCancel={onCancel} onCreated={onCreated} />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "No active zones are available for member registration.",
    );

    expect(
      screen.getByRole("button", { name: "Register member" }),
    ).toBeDisabled();

    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("displays a loading message while zones are being retrieved", () => {
    mocks.useZones.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    });

    render(<CreateMemberForm onCancel={onCancel} onCreated={onCreated} />);

    expect(screen.getByText("Loading available zones...")).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Register member" }),
    ).toBeDisabled();
  });
});
