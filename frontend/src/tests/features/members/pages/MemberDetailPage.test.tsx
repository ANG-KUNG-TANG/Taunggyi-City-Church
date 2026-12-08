import { renderEnglish as render } from "@/tests/support/renderEnglish";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { ROLE_CODES } from "@/auth/auth.types";
import type { AuthUser } from "@/auth/auth.types";
import type { MemberDetail } from "@/features/members/types/member.types";
import { MemberDetailPage } from "@/features/members/pages/MemberDetailPage";

const mocks = vi.hoisted(() => ({
  user: null as unknown,
  member: null as unknown,
  refetch: vi.fn(),
}));

vi.mock("@/auth/hooks/useAuth", () => ({
  useAuth: () => ({
    user: mocks.user,
  }),
}));

vi.mock("@/features/members/hooks/useMembers", () => ({
  useMember: () => ({
    data: mocks.member,
    isLoading: false,
    isError: false,
    refetch: mocks.refetch,
  }),
}));

vi.mock("@/features/members/components/MemberTransferForm", () => ({
  MemberTransferForm: ({ onReload }: { onReload: () => Promise<void> }) => (
    <section aria-label="Transfer form">
      <h2>Transfer member to another zone</h2>
      <button type="button" onClick={() => void onReload()}>
        Reload latest information
      </button>
    </section>
  ),
}));

const pastor: AuthUser = {
  id: "pastor-1",
  email: "pastor@example.com",
  roles: [ROLE_CODES.PASTOR],
};

const zoneLeader: AuthUser = {
  id: "leader-1",
  email: "leader@example.com",
  roles: [ROLE_CODES.ZONE_LEADER],
};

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

function renderPage(user: AuthUser) {
  mocks.user = user;

  return render(
    <MemoryRouter initialEntries={["/members/member-123"]}>
      <Routes>
        <Route path="/members/:id" element={<MemberDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("MemberDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.user = pastor;
    mocks.member = member;

    mocks.refetch.mockResolvedValue({
      isSuccess: true,
      data: member,
    });
  });

  it("displays the member's details", () => {
    renderPage(pastor);

    expect(
      screen.getByRole("heading", { name: "John Smith" }),
    ).toBeInTheDocument();

    expect(screen.getByText("North Zone")).toBeInTheDocument();
    expect(screen.getByText("Taunggyi")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
  });

  it("allows a Pastor to see the transfer button", () => {
    renderPage(pastor);

    expect(
      screen.getByRole("button", { name: "Transfer zone" }),
    ).toBeInTheDocument();
  });

  it("does not allow a Zone Leader to see the transfer button", () => {
    renderPage(zoneLeader);

    expect(
      screen.queryByRole("button", { name: "Transfer zone" }),
    ).not.toBeInTheDocument();
  });

  it("displays the transfer form when the Pastor selects Transfer zone", async () => {
    const user = userEvent.setup();

    renderPage(pastor);

    await user.click(screen.getByRole("button", { name: "Transfer zone" }));

    expect(
      screen.getByRole("region", { name: "Transfer form" }),
    ).toBeInTheDocument();
  });

  it("closes the transfer form after successfully reloading the latest member information", async () => {
    const user = userEvent.setup();

    const updatedMember: MemberDetail = {
      ...member,
      zone: "zone-2",
      zone_name: "South Zone",
      version: 8,
    };

    mocks.refetch.mockImplementation(async () => {
      mocks.member = updatedMember;

      return {
        isSuccess: true,
        data: updatedMember,
      };
    });

    renderPage(pastor);

    await user.click(screen.getByRole("button", { name: "Transfer zone" }));

    await user.click(
      screen.getByRole("button", {
        name: "Reload latest information",
      }),
    );

    await waitFor(() => {
      expect(mocks.refetch).toHaveBeenCalledTimes(1);

      expect(
        screen.queryByRole("region", { name: "Transfer form" }),
      ).not.toBeInTheDocument();

      expect(screen.getByText("South Zone")).toBeInTheDocument();
      expect(screen.getByText("8")).toBeInTheDocument();
    });
  });

  it("keeps the transfer form open when reloading fails", async () => {
    const user = userEvent.setup();

    mocks.refetch.mockResolvedValueOnce({
      isSuccess: false,
      data: undefined,
    });

    renderPage(pastor);

    await user.click(screen.getByRole("button", { name: "Transfer zone" }));

    await user.click(
      screen.getByRole("button", {
        name: "Reload latest information",
      }),
    );

    await waitFor(() => {
      expect(mocks.refetch).toHaveBeenCalledTimes(1);

      expect(
        screen.getByRole("region", { name: "Transfer form" }),
      ).toBeInTheDocument();
    });
  });
});
