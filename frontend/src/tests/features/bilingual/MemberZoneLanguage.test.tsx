import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext } from "@/auth/AuthContext";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { settingsService } from "@/features/settings/services/settingsService";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { MemberListPage } from "@/features/members/pages/MemberListPage";
import { MemberDetailPage } from "@/features/members/pages/MemberDetailPage";
import { CreateMemberForm } from "@/features/members/components/CreateMemberForm";
import { EditMemberForm } from "@/features/members/components/EditMemberForm";
import { MemberTransferForm } from "@/features/members/components/MemberTransferForm";
import type { MemberDetail } from "@/features/members/types/member.types";
import { ZoneListPage } from "@/features/zones/pages/ZoneListPage";
import { ZoneForm } from "@/features/zones/components/ZoneForm";
import { ZoneLeaderAssignmentForm } from "@/features/zones/components/ZoneLeaderAssignmentForm";
import { ZoneLeaderAssignments } from "@/features/zones/components/ZoneLeaderAssignments";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";
import {
  operationalErrorMessage,
  operationalLabels,
  operationalValidationMessage,
} from "@/i18n/operationalLabels";

const mocks = vi.hoisted(() => ({
  useMembers: vi.fn(),
  useMember: vi.fn(),
  useZones: vi.fn(),
  useZoneAssignments: vi.fn(),
  useEligibleZoneLeaders: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  transfer: vi.fn(),
  createZone: vi.fn(),
  updateZone: vi.fn(),
  deactivate: vi.fn(),
  assign: vi.fn(),
  end: vi.fn(),
}));

function mutation(mutateAsync: ReturnType<typeof vi.fn>) {
  return {
    mutateAsync,
    mutate: mutateAsync,
    isPending: false,
    isError: false,
    error: null,
  };
}

vi.mock("@/features/members/hooks/useMembers", () => ({
  useMembers: mocks.useMembers,
  useMember: mocks.useMember,
  useCreateMember: () => mutation(mocks.create),
  useUpdateMember: () => mutation(mocks.update),
  useTransferMember: () => mutation(mocks.transfer),
}));
vi.mock("@/features/members/hooks/useZones", () => ({
  useZones: mocks.useZones,
}));
vi.mock("@/features/zones/hooks/useZoneMutations", () => ({
  useCreateZone: () => mutation(mocks.createZone),
  useUpdateZone: () => mutation(mocks.updateZone),
  useDeactivateZone: () => mutation(mocks.deactivate),
}));
vi.mock("@/features/zones/hooks/useZoneAssignments", () => ({
  useZoneAssignments: mocks.useZoneAssignments,
  useEligibleZoneLeaders: mocks.useEligibleZoneLeaders,
  useCreateZoneLeaderAssignment: () => mutation(mocks.assign),
  useEndZoneLeaderAssignment: () => mutation(mocks.end),
}));

const my = operationalLabels.my;
const en = operationalLabels.en;
const zoneName = "မြောက်ပိုင်းဇုန်";
const memberName = "မောင်မောင်";
const reason = "နေအိမ်ပြောင်းရွှေ့ခြင်း";
const stamp = "2026-01-15T10:00:00Z";
const zones = [
  {
    id: "zone-1",
    name: zoneName,
    description: "Original description",
    is_active: true,
    created_at: stamp,
    updated_at: stamp,
  },
  {
    id: "zone-2",
    name: "South Zone",
    description: "",
    is_active: true,
    created_at: stamp,
    updated_at: stamp,
  },
];
const member: MemberDetail = {
  id: "member-1",
  full_name: memberName,
  phone: "09123456789",
  address: "Original address",
  notes: "Original notes",
  zone: "zone-1",
  zone_name: zoneName,
  is_active: true,
  created_at: stamp,
  updated_at: stamp,
  version: 7,
  created_by: null,
  created_by_email: null,
  updated_by: null,
  updated_by_email: null,
};
const assignment = {
  id: "assignment-1",
  zone: "zone-1",
  user: "leader-1",
  user_email: "leader@example.com",
  assigned_by: "pastor-1",
  assigned_by_email: "pastor@example.com",
  effective_from: "2000-01-01T09:00:00Z",
  effective_to: null,
  created_at: stamp,
};
const query = <T,>(data: T) => ({
  data,
  isLoading: false,
  isFetching: false,
  isError: false,
  isSuccess: true,
  error: null,
  refetch: vi.fn(),
});
const callbacks = () => ({
  onCancel: vi.fn(),
  onUpdated: vi.fn(),
  onReload: vi.fn().mockResolvedValue(undefined),
});

function mount(children: ReactNode, role = "PASTOR", path = "/") {
  vi.spyOn(settingsService, "getPreferences").mockResolvedValue({
    preferred_language: "en",
  });
  vi.spyOn(settingsService, "updateLanguage").mockImplementation(
    async (language) => ({ preferred_language: language }),
  );
  return render(
    <AuthContext.Provider
      value={{
        user: { id: "reviewer", email: "reviewer@example.com", roles: [role] },
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <LanguageProvider
        accountId="reviewer"
        sessionVersion={getAuthSessionVersion()}
      >
        <LanguageSelector />
        <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
      </LanguageProvider>
    </AuthContext.Provider>,
  );
}

async function burmese(user: ReturnType<typeof userEvent.setup>) {
  const selector = screen.getByRole("combobox", {
    name: translations.en.common.language,
  });
  await waitFor(() => expect(selector).toBeEnabled());
  await user.selectOptions(selector, "my");
  expect(
    await screen.findByRole("combobox", {
      name: translations.my.common.language,
    }),
  ).toHaveValue("my");
  expect(settingsService.updateLanguage).toHaveBeenCalledWith(
    "my",
    getAuthSessionVersion(),
    expect.any(AbortSignal),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.useMembers.mockReturnValue(
    query({ count: 1, next: null, previous: null, results: [member] }),
  );
  mocks.useMember.mockReturnValue(query(member));
  mocks.useZones.mockReturnValue(query(zones));
  mocks.useZoneAssignments.mockReturnValue(query([assignment]));
  mocks.useEligibleZoneLeaders.mockReturnValue(
    query([
      {
        id: "leader-1",
        email: "leader@example.com",
        first_name: "John",
        last_name: "Smith",
      },
    ]),
  );
  for (const mock of [
    mocks.create,
    mocks.update,
    mocks.transfer,
    mocks.createZone,
    mocks.updateZone,
    mocks.deactivate,
    mocks.assign,
    mocks.end,
  ])
    mock.mockResolvedValue({});
});
afterEach(() => {
  cleanup();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  vi.restoreAllMocks();
});

describe("Bilingual Members and Zones", () => {
  it.each(["PASTOR", "ZONE_LEADER"])(
    "translates the member directory and retains search input for %s",
    async (role) => {
      const user = userEvent.setup();
      mount(<MemberListPage />, role);
      await user.type(
        screen.getByPlaceholderText(en.searchPlaceholder),
        memberName,
      );
      await burmese(user);
      expect(
        screen.getByRole("heading", { name: my.members }),
      ).toBeInTheDocument();
      expect(screen.getByPlaceholderText(my.searchPlaceholder)).toHaveValue(
        memberName,
      );
      expect(screen.getByRole("link", { name: memberName })).toHaveAttribute(
        "href",
        "/members/member-1",
      );
      expect(screen.getByText(my.active)).toBeInTheDocument();
      await waitFor(() =>
        expect(mocks.useMembers).toHaveBeenLastCalledWith(
          expect.objectContaining({ search: memberName }),
        ),
      );
    },
  );

  it("retranslates visible validation errors and preserves Unicode registration payload", async () => {
    const user = userEvent.setup();
    const onCreated = vi.fn();
    mount(<CreateMemberForm onCancel={vi.fn()} onCreated={onCreated} />);
    await user.type(screen.getByPlaceholderText(en.enterFullName), " ");
    await user.click(screen.getByRole("button", { name: en.registerMember }));
    expect(await screen.findByText(en.selectZoneRequired)).toBeInTheDocument();
    await burmese(user);
    expect(screen.getByText(my.selectZoneRequired)).toBeInTheDocument();
    expect(screen.getByText(my.fullNameRequired)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(my.enterFullName)).toHaveValue(" ");
    await user.selectOptions(
      screen.getByRole("combobox", { name: new RegExp(my.zone) }),
      "zone-1",
    );
    await user.clear(screen.getByPlaceholderText(my.enterFullName));
    await user.type(screen.getByPlaceholderText(my.enterFullName), memberName);
    await user.type(screen.getByLabelText(my.address), "တောင်ကြီး");
    await user.click(screen.getByRole("button", { name: my.registerMember }));
    await waitFor(() => {
      expect(mocks.create).toHaveBeenCalledWith({
        zone_id: "zone-1",
        full_name: memberName,
        phone: "",
        address: "တောင်ကြီး",
        notes: "",
      });
      expect(onCreated).toHaveBeenCalled();
    });
  });

  it.each(["PASTOR", "ZONE_LEADER"])(
    "translates member details without expanding transfer permission for %s",
    async (role) => {
      const user = userEvent.setup();
      mount(
        <Routes>
          <Route path="/members/:id" element={<MemberDetailPage />} />
        </Routes>,
        role,
        "/members/member-1",
      );
      await burmese(user);
      expect(
        screen.getByRole("heading", { name: memberName }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: my.personalInfo }),
      ).toBeInTheDocument();
      expect(screen.getByText("Original address")).toBeInTheDocument();
      expect(
        Boolean(screen.queryByRole("button", { name: my.transferZone })),
      ).toBe(role === "PASTOR");
    },
  );

  it("keeps an edit draft and the original optimistic concurrency version", async () => {
    const user = userEvent.setup();
    mount(<EditMemberForm member={member} {...callbacks()} />);
    await user.clear(screen.getByLabelText(/Full name/));
    await user.type(screen.getByPlaceholderText(en.enterFullName), "မမ");
    await burmese(user);
    expect(screen.getByPlaceholderText(my.enterFullName)).toHaveValue("မမ");
    await user.click(screen.getByRole("button", { name: my.save }));
    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith({
        id: member.id,
        payload: {
          full_name: "မမ",
          phone: member.phone,
          address: member.address,
          notes: member.notes,
          expected_version: 7,
        },
      }),
    );
  });

  it("preserves a transfer review and submitted reason across language switching", async () => {
    const user = userEvent.setup();
    mount(
      <MemberTransferForm
        member={member}
        onCancel={vi.fn()}
        onTransferred={vi.fn()}
        onReload={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: /Destination zone/ }),
      "zone-2",
    );
    await user.type(screen.getByPlaceholderText(en.reasonPlaceholder), reason);
    await user.click(screen.getByRole("button", { name: en.reviewTransfer }));
    await burmese(user);
    expect(
      screen.getByRole("heading", { name: my.confirmTransferHeading }),
    ).toBeInTheDocument();
    expect(screen.getByText(reason)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: my.confirmTransfer }));
    await waitFor(() =>
      expect(mocks.transfer).toHaveBeenCalledWith({
        id: member.id,
        payload: { destination_zone_id: "zone-2", reason, expected_version: 7 },
      }),
    );
  });

  it("localizes the zone directory and confirmation without changing the zone ID", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    mount(<ZoneListPage />);
    await burmese(user);
    expect(screen.getByRole("heading", { name: my.zones })).toBeInTheDocument();
    expect(screen.getByText(zoneName)).toBeInTheDocument();
    expect(screen.getByText("Original description")).toBeInTheDocument();
    await user.click(
      screen.getAllByRole("button", { name: my.deactivate })[0]!,
    );
    expect(confirm).toHaveBeenCalledWith(
      my.deactivateConfirm.replace("{zone}", zoneName),
    );
    expect(mocks.deactivate).toHaveBeenCalledWith("zone-1");
  });

  it("retains zone form data and submits original Unicode values", async () => {
    const user = userEvent.setup();
    mount(<ZoneForm onCancel={vi.fn()} onSaved={vi.fn()} />);
    await user.type(screen.getByPlaceholderText(en.enterZoneName), zoneName);
    await user.type(
      screen.getByPlaceholderText(en.optionalDescription),
      "ဖော်ပြချက်",
    );
    await burmese(user);
    expect(screen.getByPlaceholderText(my.enterZoneName)).toHaveValue(zoneName);
    await user.click(screen.getByRole("button", { name: my.createZone }));
    await waitFor(() =>
      expect(mocks.createZone).toHaveBeenCalledWith({
        name: zoneName,
        description: "ဖော်ပြချက်",
      }),
    );
  });

  it("localizes the assignment form and preserves invalid period protection", async () => {
    const user = userEvent.setup();
    mount(<ZoneLeaderAssignmentForm zoneId="zone-1" assignments={[]} />);
    fireEvent.change(screen.getByLabelText(en.effectiveFrom), {
      target: { value: "2027-01-02T12:00" },
    });
    fireEvent.change(screen.getByLabelText(en.effectiveTo), {
      target: { value: "2027-01-01T12:00" },
    });
    await burmese(user);
    expect(screen.getByLabelText(my.effectiveFrom)).toHaveValue(
      "2027-01-02T12:00",
    );
    expect(screen.getByText(my.endAfterStart)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: my.createAssignment }),
    ).toBeDisabled();
    expect(mocks.assign).not.toHaveBeenCalled();
  });

  it("translates assignment status and end confirmation while preserving identity", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    mount(
      <ZoneLeaderAssignments zoneId="zone-1" zoneName={zoneName} isActive />,
    );
    await burmese(user);
    expect(
      screen.getByRole("heading", { name: my.leaderAssignments }),
    ).toBeInTheDocument();
    expect(screen.getByText(my.active)).toBeInTheDocument();
    expect(screen.getByText("leader@example.com")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: my.endAssignment }));
    expect(confirm).toHaveBeenCalledWith(
      my.endConfirm
        .replace("{email}", "leader@example.com")
        .replace("{zone}", zoneName),
    );
    expect(mocks.end).toHaveBeenCalledWith({
      zoneId: "zone-1",
      assignmentId: "assignment-1",
    });
  });

  it("keeps paired translation keys and safe localized errors", () => {
    expect(Object.keys(my).sort()).toEqual(Object.keys(en).sort());
    expect(
      Object.values(my).every((label) => /[\u1000-\u109f]/.test(label)),
    ).toBe(true);
    expect(operationalValidationMessage(en.fullNameRequired, "my")).toBe(
      my.fullNameRequired,
    );
    expect(operationalValidationMessage(undefined, "my")).toBeUndefined();
    expect(
      operationalErrorMessage(
        {
          isAxiosError: true,
          response: {
            status: 400,
            data: { detail: "Unrecognized server detail" },
          },
        },
        my.registerError,
        "my",
      ),
    ).toBe(my.registerError);
    expect(
      operationalErrorMessage(
        { isAxiosError: true, response: { status: 403 } },
        my.registerError,
        "my",
      ),
    ).toBe(my.permissionError);
    expect(
      operationalErrorMessage(
        {
          isAxiosError: true,
          response: { status: 400, data: { detail: en.duplicateZone } },
        },
        my.createZoneError,
        "my",
      ),
    ).toBe(my.duplicateZone);
  });
});
