import { act, cleanup, render, screen, within } from "@testing-library/react";

import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppRouter } from "@/app/router";
import { AuthContext } from "@/auth/AuthContext";
import { ROLE_CODES } from "@/auth/auth.types";
import { LanguageProvider } from "@/i18n/LanguageProvider";

import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";

import { systemConfigurationLabels } from "@/features/administration/i18n/systemConfigurationLabels";
import { administrationService } from "@/features/administration/services/administrationService";
import { systemConfigurationService } from "@/features/administration/services/systemConfigurationService";
import { churchInfoService } from "@/features/churchInfo/services/churchInfoService";
import { churchInfoKeys } from "@/features/churchInfo/hooks/useChurchInfo";
import { activityService } from "@/features/activities/services/activityService";
import { announcementService } from "@/features/announcements/services/announcementService";

import type {
  ChurchInformationConfiguration,
  SystemConfiguration,
} from "@/features/administration/types/systemConfiguration.types";

const en = systemConfigurationLabels.en;

const initialRecord: ChurchInformationConfiguration = {
  church_name: "Configuration Integration Church",
  description: "Integration test church description.",
  address: "Taunggyi, Myanmar",
  phone: "+959123456789",
  email: "configuration@example.com",
  website: "https://example.com",
  service_times: [{ day: "Sunday", time: "09:00" }],
  social_links: [],
  is_published: false,
  updated_at: "2026-12-07T09:00:00.123456Z",
};

const overview: SystemConfiguration = {
  church_information: {
    configured: true,
    is_published: false,
  },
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

let serverRecord: ChurchInformationConfiguration;
let queryClient: QueryClient;
let revision: number;

function mount(path: string) {
  window.history.replaceState({}, "", path);

  const view = render(
    <AuthContext.Provider
      value={{
        user: {
          id: "configuration-navigation-admin",
          email: "admin@example.com",
          roles: [ROLE_CODES.ADMINISTRATOR],
        },
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn().mockResolvedValue(undefined),
      }}
    >
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <AppRouter />
        </LanguageProvider>
      </QueryClientProvider>
    </AuthContext.Provider>,
  );

  return {
    ...view,
    user: userEvent.setup(),
  };
}

async function savePublication(
  user: ReturnType<typeof userEvent.setup>,
  published: boolean,
) {
  const checkbox = await screen.findByRole("checkbox", {
    name: en.fields.is_published,
  });

  if (published) {
    expect(checkbox).not.toBeChecked();
  } else {
    expect(checkbox).toBeChecked();
  }

  await user.click(checkbox);

  await user.click(screen.getByRole("button", { name: en.save }));

  expect(
    screen.getByText(published ? en.confirmPublished : en.confirmUnpublished),
  ).toBeInTheDocument();

  await user.click(
    screen.getByRole("button", {
      name: en.confirmSave,
    }),
  );

  expect(await screen.findByText(en.saved)).toBeInTheDocument();
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = "en";

  vi.spyOn(activityService, "getPublicActivities").mockResolvedValue([]);
  vi.spyOn(announcementService, "getPublicAnnouncements").mockResolvedValue({
    count: 0,
    next: null,
    previous: null,
    results: [],
  });
  serverRecord = structuredClone(initialRecord);
  revision = 0;

  queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 60000,
      },
      mutations: {
        retry: false,
        gcTime: 0,
      },
    },
  });

  vi.spyOn(administrationService, "getSummary").mockResolvedValue({
    staff: {
      total: 3,
      active: 3,
      inactive: 0,
    },
    roles: [
      ROLE_CODES.ADMINISTRATOR,
      ROLE_CODES.PASTOR,
      ROLE_CODES.ZONE_LEADER,
    ],
    audit_events: 0,
    system: {
      application: "Taunggyi City Church",
      api_version: "v1",
      timezone: "UTC",
      server_time: "2026-12-07T09:00:00Z",
      database_engine: "postgresql",
    },
  });

  vi.spyOn(administrationService, "getAuditLogs").mockResolvedValue({
    count: 0,
    next: null,
    previous: null,
    results: [],
  });

  vi.spyOn(systemConfigurationService, "getOverview").mockImplementation(
    async () => ({
      ...overview,
      church_information: {
        configured: true,
        is_published: serverRecord.is_published,
      },
    }),
  );

  vi.spyOn(systemConfigurationService, "getInformation").mockImplementation(
    async () => structuredClone(serverRecord),
  );

  vi.spyOn(systemConfigurationService, "saveInformation").mockImplementation(
    async ({ expected_updated_at, ...fields }) => {
      if (expected_updated_at !== serverRecord.updated_at) {
        throw {
          isAxiosError: true,
          response: { status: 409 },
        };
      }

      revision += 1;

      serverRecord = {
        ...fields,
        updated_at: `2026-12-07T09:00:00.${String(123456 + revision)}Z`,
      };

      return structuredClone(serverRecord);
    },
  );

  vi.spyOn(churchInfoService, "getPublicChurchInformation").mockImplementation(
    async () => {
      if (!serverRecord.is_published) {
        throw {
          isAxiosError: true,
          response: { status: 404 },
        };
      }

      const { is_published: _publicationStatus, ...publicInformation } =
        serverRecord;

      return structuredClone(publicInformation);
    },
  );
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.lang = "en";
  window.history.replaceState({}, "", "/");
});

describe("System Configuration integration", () => {
  it.each(["en", "my"] as const)(
    "supports administration navigation in %s",
    async (language) => {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);

      const s = systemConfigurationLabels[language];
      const t = translations[language];

      const { user } = mount("/administration");

      const main = screen.getByRole("main");

      const card = await within(main).findByRole("link", {
        name: `${s.title} ${s.description}`,
      });

      expect(card).toHaveAttribute("href", "/administration/configuration");

      const modules = within(main).getByRole("region", {
        name: t.administration.systemModules,
      });

      expect(
        within(modules).getByRole("link", {
          name: t.administration.systemConfiguration,
        }),
      ).toHaveAttribute("href", "/administration/configuration");

      await user.click(card);

      expect(
        await screen.findByRole("heading", {
          name: s.title,
        }),
      ).toBeInTheDocument();

      expect(await screen.findByLabelText(s.fields.church_name)).toHaveValue(
        initialRecord.church_name,
      );

      expect(screen.getAllByRole("navigation").length).toBeGreaterThan(0);

      expect(window.location.pathname).toBe("/administration/configuration");

      await user.click(screen.getByRole("link", { name: s.back }));

      expect(
        await screen.findByRole("heading", {
          name: t.common.administration,
        }),
      ).toBeInTheDocument();

      const updatedModules = screen.getByRole("region", {
        name: t.administration.systemModules,
      });

      await user.click(
        within(updatedModules).getByRole("link", {
          name: t.administration.systemConfiguration,
        }),
      );

      expect(await screen.findByLabelText(s.fields.church_name)).toHaveValue(
        initialRecord.church_name,
      );

      expect(window.location.pathname).toBe("/administration/configuration");
    },
  );

  it("refreshes public information after publication and unpublication", async () => {
    const initialPublicPage = mount("/");

    expect(
      await screen.findByText(
        "Some church information is temporarily unavailable.",
      ),
    ).toBeInTheDocument();

    expect(
      screen.queryAllByRole("link", {
        name: initialRecord.phone,
      }),
    ).toHaveLength(0);

    initialPublicPage.unmount();

    const publisher = mount("/administration/configuration");

    await savePublication(publisher.user, true);

    expect(serverRecord.is_published).toBe(true);

    publisher.unmount();

    const publishedPage = mount("/");

    expect(
      await screen.findByText(`Welcome to ${initialRecord.church_name}`),
    ).toBeInTheDocument();

    expect(
      screen.getAllByRole("link", {
        name: initialRecord.phone,
      }),
    ).toHaveLength(2);

    publishedPage.unmount();

    const unpublisher = mount("/administration/configuration");

    await savePublication(unpublisher.user, false);

    expect(serverRecord.is_published).toBe(false);

    expect(queryClient.getQueryData(churchInfoKeys.public())).toBeUndefined();

    unpublisher.unmount();

    mount("/");

    expect(
      await screen.findByText(
        "Some church information is temporarily unavailable.",
      ),
    ).toBeInTheDocument();

    expect(
      screen.queryByText(`Welcome to ${initialRecord.church_name}`),
    ).not.toBeInTheDocument();

    expect(
      screen.queryAllByRole("link", {
        name: initialRecord.phone,
      }),
    ).toHaveLength(0);

    expect(
      screen.queryByRole("heading", {
        name: "Service Times",
      }),
    ).not.toBeInTheDocument();
  });

  it("hides cached details when a public refresh returns 404", async () => {
    serverRecord.is_published = true;

    mount("/");

    expect(
      await screen.findAllByRole("link", {
        name: initialRecord.phone,
      }),
    ).toHaveLength(2);

    serverRecord.is_published = false;

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: churchInfoKeys.public(),
        exact: true,
      });
    });

    expect(
      await screen.findByText(
        "Some church information is temporarily unavailable.",
      ),
    ).toBeInTheDocument();

    expect(
      screen.queryAllByRole("link", {
        name: initialRecord.phone,
      }),
    ).toHaveLength(0);

    expect(
      screen.queryByRole("heading", {
        name: "Service Times",
      }),
    ).not.toBeInTheDocument();
  });
});
