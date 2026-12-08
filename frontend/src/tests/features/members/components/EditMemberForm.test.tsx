import { renderEnglish as render } from "@/tests/support/renderEnglish";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { EditMemberForm } from "@/features/members/components/EditMemberForm";
import type { MemberDetail } from "@/features/members/types/member.types";

const mocks = vi.hoisted(() => ({
  useUpdateMember: vi.fn(),
  mutateAsync: vi.fn(),
}));

vi.mock("@/features/members/hooks/useMembers", () => ({
  useUpdateMember: mocks.useUpdateMember,
}));

const member: MemberDetail = {
  id: "member-1",
  zone: "zone-1",
  zone_name: "North Zone",
  full_name: "John Smith",
  phone: "09123456789",
  address: "Taunggyi, Myanmar",
  notes: "Regular attendee",
  is_active: true,
  version: 3,
  created_at: "2026-01-01T10:00:00Z",
  updated_at: "2026-01-02T10:00:00Z",
  created_by: null,
  created_by_email: null,
  updated_by: null,
  updated_by_email: null,
};

describe("EditMemberForm", () => {
  const onCancel = vi.fn();
  const onUpdated = vi.fn();
  const onReload = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();

    mocks.mutateAsync.mockResolvedValue({});

    mocks.useUpdateMember.mockReturnValue({
      mutateAsync: mocks.mutateAsync,
      isPending: false,
      isError: false,
      error: null,
    });
  });

  it("renders the existing member information", () => {
    render(
      <EditMemberForm
        member={member}
        onCancel={onCancel}
        onUpdated={onUpdated}
        onReload={onReload}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "Edit member information",
      }),
    ).toBeInTheDocument();

    expect(screen.getByPlaceholderText("Enter full name")).toHaveValue(
      "John Smith",
    );

    expect(screen.getByPlaceholderText("Enter phone number")).toHaveValue(
      "09123456789",
    );

    expect(
      screen.getByPlaceholderText("Enter residential address"),
    ).toHaveValue("Taunggyi, Myanmar");

    expect(screen.getByPlaceholderText("Optional information")).toHaveValue(
      "Regular attendee",
    );
  });

  it("displays validation errors when the full name is empty", async () => {
    const user = userEvent.setup();

    render(
      <EditMemberForm
        member={member}
        onCancel={onCancel}
        onUpdated={onUpdated}
        onReload={onReload}
      />,
    );

    const fullNameInput = screen.getByPlaceholderText("Enter full name");

    await user.clear(fullNameInput);
    await user.type(fullNameInput, " ");

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText("Full name is required."),
    ).toBeInTheDocument();

    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("submits updated information with the expected member version", async () => {
    const user = userEvent.setup();

    render(
      <EditMemberForm
        member={member}
        onCancel={onCancel}
        onUpdated={onUpdated}
        onReload={onReload}
      />,
    );

    const fullNameInput = screen.getByPlaceholderText("Enter full name");

    await user.clear(fullNameInput);
    await user.type(fullNameInput, "John Updated");

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(mocks.mutateAsync).toHaveBeenCalledWith({
        id: "member-1",
        payload: {
          full_name: "John Updated",
          phone: "09123456789",
          address: "Taunggyi, Myanmar",
          notes: "Regular attendee",
          expected_version: 3,
        },
      });
    });

    expect(onUpdated).toHaveBeenCalledTimes(1);
  });

  it("displays an API error when the update fails", () => {
    mocks.useUpdateMember.mockReturnValue({
      mutateAsync: mocks.mutateAsync,
      isPending: false,
      isError: true,
      error: new Error("Update failed"),
    });

    render(
      <EditMemberForm
        member={member}
        onCancel={onCancel}
        onUpdated={onUpdated}
        onReload={onReload}
      />,
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("displays a version conflict and allows reloading the latest information", async () => {
    const user = userEvent.setup();

    mocks.mutateAsync.mockRejectedValue(
      new AxiosError("Conflict", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 409,
        statusText: "Conflict",
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {},
      }),
    );

    render(
      <EditMemberForm
        member={member}
        onCancel={onCancel}
        onUpdated={onUpdated}
        onReload={onReload}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText("This member has been modified by another user."),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Reload latest information",
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "Reload latest information",
      }),
    );

    await waitFor(() => {
      expect(onReload).toHaveBeenCalledTimes(1);
    });

    expect(onUpdated).not.toHaveBeenCalled();
  });
});
