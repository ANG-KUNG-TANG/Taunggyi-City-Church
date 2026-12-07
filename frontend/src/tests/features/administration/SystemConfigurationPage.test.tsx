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
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY } from "@/i18n/config";
import { churchInfoKeys } from "@/features/churchInfo/hooks/useChurchInfo";
import { SystemConfigurationPage } from "@/features/administration/pages/SystemConfigurationPage";
import { systemConfigurationLabels } from "@/features/administration/i18n/systemConfigurationLabels";
import { systemConfigurationService } from "@/features/administration/services/systemConfigurationService";
import type {
  ChurchInformationConfiguration,
  SystemConfiguration,
} from "@/features/administration/types/systemConfiguration.types";

const en = systemConfigurationLabels.en;
const my = systemConfigurationLabels.my;
const record: ChurchInformationConfiguration = {
  church_name: "Taunggyi City Church",
  description: "Church community",
  address: "Taunggyi, Myanmar",
  phone: "",
  email: "",
  website: "",
  service_times: [{ day: "Sunday", time: "09:00" }],
  social_links: [{ platform: "Facebook", url: "https://facebook.com/example" }],
  is_published: false,
  updated_at: "2026-12-07T09:00:00.123456Z",
};
const nextVersion = "2026-12-07T09:01:00.654321Z";
const overview: SystemConfiguration = {
  church_information: { configured: true, is_published: false },
  regional: {
    timezone: "UTC",
    use_timezone: true,
    supported_languages: ["en", "my"],
    default_language: "en",
  },
  financial: {
    currency_code_pattern: "^[A-Z]{3}$",
    currency_code_max_length: 3,
    payment_method_max_length: 40,
    fund_transaction_types: ["INCOME", "EXPENSE"],
    category_scopes: ["DONATION", "FUND", "BOTH"],
  },
  system: {
    application: "Taunggyi City Church",
    api_version: "v1",
    database_engine: "postgresql",
  },
};

function mount(roles: string[] | null = [ROLE_CODES.ADMINISTRATOR]) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 60000 },
      mutations: { retry: false, gcTime: 0 },
    },
  });
  render(
    <AuthContext.Provider
      value={{
        user:
          roles === null
            ? null
            : {
                id: "configuration-test-admin",
                email: "admin@example.com",
                roles,
              },
        isAuthenticated: roles !== null,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <MemoryRouter>
            <SystemConfigurationPage />
          </MemoryRouter>
        </LanguageProvider>
      </QueryClientProvider>
    </AuthContext.Provider>,
  );
  return { user: userEvent.setup(), queryClient };
}

async function editName(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) {
  const input = await screen.findByLabelText(en.fields.church_name);
  await user.clear(input);
  await user.type(input, name);
}

async function confirmSave(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: en.save }));
  expect(systemConfigurationService.saveInformation).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: en.confirmSave }));
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = "en";
  vi.spyOn(systemConfigurationService, "getOverview").mockResolvedValue(
    overview,
  );
  vi.spyOn(systemConfigurationService, "getInformation").mockResolvedValue(
    record,
  );
  vi.spyOn(systemConfigurationService, "saveInformation").mockImplementation(
    async ({ expected_updated_at: _version, ...fields }) => ({
      ...fields,
      updated_at: nextVersion,
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.lang = "en";
});

describe("System Configuration page", () => {
  it("loads the private configuration and displays read-only settings", async () => {
    mount();
    expect(await screen.findByLabelText(en.fields.church_name)).toHaveValue(
      record.church_name,
    );
    expect(screen.getByRole("button", { name: en.save })).toBeDisabled();
    const regional = await screen.findByRole("region", { name: en.regional });
    expect(within(regional).getByText("UTC")).toBeInTheDocument();
    expect(within(regional).queryByRole("textbox")).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: en.financial })).getByText(
        "Income, Expense",
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: en.technical })).getByText(
        "postgresql",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: en.back })).toHaveAttribute(
      "href",
      "/administration",
    );
  });

  it("creates missing configuration with a null version and publication off", async () => {
    vi.mocked(systemConfigurationService.getInformation).mockResolvedValue(
      null,
    );
    const { user } = mount();
    expect(await screen.findByText(en.notConfigured)).toBeInTheDocument();
    await editName(user, "New Church");
    await confirmSave(user);
    expect(await screen.findByText(en.saved)).toBeInTheDocument();
    expect(systemConfigurationService.saveInformation).toHaveBeenCalledWith(
      expect.objectContaining({
        church_name: "New Church",
        expected_updated_at: null,
        is_published: false,
        service_times: [],
        social_links: [],
      }),
      getAuthSessionVersion(),
    );
  });

  it("preserves timestamp precision and refreshes the public cache after saving", async () => {
    const { user, queryClient } = mount();
    queryClient.setQueryData(churchInfoKeys.public(), record);
    expect(queryClient.getQueryData(churchInfoKeys.public())).toEqual(record);
    await editName(user, "Updated Church");
    await confirmSave(user);
    expect(await screen.findByText(en.saved)).toBeInTheDocument();
    expect(systemConfigurationService.saveInformation).toHaveBeenCalledWith(
      expect.objectContaining({
        church_name: "Updated Church",
        expected_updated_at: record.updated_at,
      }),
      getAuthSessionVersion(),
    );
    expect(queryClient.getQueryData(churchInfoKeys.public())).toBeUndefined();
    expect(screen.getByRole("button", { name: en.save })).toBeDisabled();
  });

  it("requires explicit confirmation for publishing and supports cancellation", async () => {
    const { user } = mount();
    await user.click(
      await screen.findByRole("checkbox", { name: en.fields.is_published }),
    );
    await user.click(screen.getByRole("button", { name: en.save }));
    expect(screen.getByText(en.confirmPublished)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.cancel }));
    expect(systemConfigurationService.saveInformation).not.toHaveBeenCalled();
    await confirmSave(user);
    expect(await screen.findByText(en.saved)).toBeInTheDocument();
    expect(systemConfigurationService.saveInformation).toHaveBeenCalledWith(
      expect.objectContaining({ is_published: true }),
      getAuthSessionVersion(),
    );
  });

  it("adds and removes schedules and social links without sending local row keys", async () => {
    const { user } = mount();
    await user.click(
      await screen.findByRole("button", { name: `${en.removeService} 1` }),
    );
    await user.click(screen.getByRole("button", { name: en.addService }));
    await user.type(screen.getByLabelText(`${en.day} 1`), "Saturday");
    await user.type(screen.getByLabelText(`${en.time} 1`), "10:00");
    await user.click(
      screen.getByRole("button", { name: `${en.removeSocial} 1` }),
    );
    await user.click(screen.getByRole("button", { name: en.addSocial }));
    await user.type(screen.getByLabelText(`${en.platform} 1`), "YouTube");
    await user.type(
      screen.getByLabelText(`${en.url} 1`),
      "https://youtube.com/example",
    );
    await confirmSave(user);
    expect(await screen.findByText(en.saved)).toBeInTheDocument();
    expect(systemConfigurationService.saveInformation).toHaveBeenCalledWith(
      expect.objectContaining({
        service_times: [{ day: "Saturday", time: "10:00" }],
        social_links: [
          { platform: "YouTube", url: "https://youtube.com/example" },
        ],
      }),
      getAuthSessionVersion(),
    );
  });

  it("rejects invalid local values without submitting", async () => {
    const { user } = mount();
    await user.clear(await screen.findByLabelText(en.fields.church_name));
    await user.type(
      screen.getByLabelText(en.fields.website),
      "javascript:alert(1)",
    );
    await user.click(screen.getByRole("button", { name: en.save }));
    expect(screen.getByRole("alert")).toHaveTextContent(en.validation);
    expect(screen.getByLabelText(en.fields.church_name)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByLabelText(en.fields.website)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(systemConfigurationService.saveInformation).not.toHaveBeenCalled();
  });

  it("retains stale edits on conflict and reloads only after confirmation", async () => {
    vi.mocked(systemConfigurationService.saveInformation).mockRejectedValueOnce(
      { isAxiosError: true, response: { status: 409 } },
    );
    const { user } = mount();
    await editName(user, "Unsaved Church");
    await confirmSave(user);
    expect(await screen.findByText(en.conflict)).toBeInTheDocument();
    expect(screen.getByLabelText(en.fields.church_name)).toHaveValue(
      "Unsaved Church",
    );
    expect(screen.getByRole("button", { name: en.save })).toBeDisabled();
    vi.mocked(systemConfigurationService.getInformation).mockResolvedValue({
      ...record,
      church_name: "New Server Version",
      updated_at: nextVersion,
    });
    await user.click(screen.getByRole("button", { name: en.reload }));
    expect(screen.getByLabelText(en.fields.church_name)).toHaveValue(
      "Unsaved Church",
    );
    await user.click(screen.getByRole("button", { name: en.confirmReload }));
    await waitFor(() =>
      expect(screen.getByLabelText(en.fields.church_name)).toHaveValue(
        "New Server Version",
      ),
    );
    expect(screen.queryByText(en.conflict)).not.toBeInTheDocument();
    await editName(user, "Reconciled Church");
    await user.click(screen.getByRole("button", { name: en.save }));
    await user.click(screen.getByRole("button", { name: en.confirmSave }));
    await waitFor(() =>
      expect(
        systemConfigurationService.saveInformation,
      ).toHaveBeenLastCalledWith(
        expect.objectContaining({ expected_updated_at: nextVersion }),
        getAuthSessionVersion(),
      ),
    );
  });

  it("retains edits and localizes backend validation errors", async () => {
    vi.mocked(systemConfigurationService.saveInformation).mockRejectedValueOnce(
      {
        isAxiosError: true,
        response: {
          status: 400,
          data: {
            error: { details: { church_name: ["Invalid backend field"] } },
          },
        },
      },
    );
    const { user } = mount();
    await editName(user, "Rejected Name");
    await confirmSave(user);
    expect(await screen.findByText(en.validation)).toBeInTheDocument();
    expect(screen.getByLabelText(en.fields.church_name)).toHaveValue(
      "Rejected Name",
    );
    expect(screen.getByLabelText(en.fields.church_name)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.queryByText("Invalid backend field")).not.toBeInTheDocument();
  });

  it("discards edits only after confirmation", async () => {
    const { user } = mount();
    await editName(user, "Unsaved Name");
    await user.click(screen.getByRole("button", { name: en.discard }));
    await user.click(screen.getByRole("button", { name: en.confirmDiscard }));
    expect(screen.getByLabelText(en.fields.church_name)).toHaveValue(
      record.church_name,
    );
    expect(systemConfigurationService.saveInformation).not.toHaveBeenCalled();
  });

  it("allows retry after an initial private information load error", async () => {
    vi.mocked(systemConfigurationService.getInformation).mockRejectedValueOnce(
      new Error("Network"),
    );
    const { user } = mount();
    expect(await screen.findByText(en.loadError)).toBeInTheDocument();
    expect(
      screen.queryByLabelText(en.fields.church_name),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.retry }));
    expect(await screen.findByLabelText(en.fields.church_name)).toHaveValue(
      record.church_name,
    );
  });

  it.each([
    { label: "anonymous", roles: null },
    { label: "Pastor", roles: [ROLE_CODES.PASTOR] },
    { label: "Zone Leader", roles: [ROLE_CODES.ZONE_LEADER] },
    { label: "roleless staff", roles: [] },
  ])("denies configuration access for $label", ({ roles }) => {
    mount(roles);
    expect(screen.getByRole("alert")).toHaveTextContent(en.restricted);
    expect(systemConfigurationService.getOverview).not.toHaveBeenCalled();
    expect(systemConfigurationService.getInformation).not.toHaveBeenCalled();
  });

  it("retains the draft when conflict reload fails", async () => {
    vi.mocked(systemConfigurationService.saveInformation).mockRejectedValueOnce(
      { isAxiosError: true, response: { status: 409 } },
    );
    const { user } = mount();
    await editName(user, "Unsaved Church");
    await confirmSave(user);
    expect(await screen.findByText(en.conflict)).toBeInTheDocument();
    vi.mocked(systemConfigurationService.getInformation).mockRejectedValueOnce(
      new Error("Network"),
    );
    await user.click(screen.getByRole("button", { name: en.reload }));
    await user.click(screen.getByRole("button", { name: en.confirmReload }));
    expect(await screen.findByText(en.reloadError)).toBeInTheDocument();
    expect(screen.getByLabelText(en.fields.church_name)).toHaveValue(
      "Unsaved Church",
    );
    expect(screen.getByRole("button", { name: en.save })).toBeDisabled();
  });

  it("does not render the private editor when the server denies access", async () => {
    vi.mocked(systemConfigurationService.getInformation).mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 403 },
    });
    mount();
    expect(await screen.findByText(en.restricted)).toBeInTheDocument();
    expect(
      screen.queryByLabelText(en.fields.church_name),
    ).not.toBeInTheDocument();
  });

  it("renders Burmese application labels and preserves the stored church values", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "my");
    mount([ROLE_CODES.ADMINISTRATOR, ROLE_CODES.PASTOR]);
    expect(screen.getByRole("heading", { name: my.title })).toBeInTheDocument();
    expect(await screen.findByLabelText(my.fields.church_name)).toHaveValue(
      record.church_name,
    );
    expect(screen.getByRole("button", { name: my.save })).toBeInTheDocument();
    expect(
      await screen.findByRole("region", { name: my.regional }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: my.financial })).getByText(
        `${my.fundNames.INCOME}, ${my.fundNames.EXPENSE}`,
      ),
    ).toBeInTheDocument();
  });
});
