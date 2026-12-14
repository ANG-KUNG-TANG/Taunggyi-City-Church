import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthContextValue } from "@/auth/AuthContext";
import { ProtectedRoute } from "@/app/ProtectedRoute";
import { PublicRoute } from "@/app/routes/PublicRoute";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { Spinner } from "@/components/ui/Spinner";
import { HomePage } from "@/pages/HomePage";
import { LoginPage } from "@/pages/LoginPage";
import { ForbiddenPage } from "@/pages/ForbiddenPage";
import { NotFoundPage } from "@/pages/NotfoundPage";
import { PublicActivitiesPage } from "@/features/activities/pages/PublicActivitiesPage";
import { PublicActivityDetailPage } from "@/features/activities/pages/PublicActivityDetailPage";
import { PublicAnnouncementsPage } from "@/features/announcements/pages/PublicAnnouncementsPage";
import { PublicAnnouncementDetailPage } from "@/features/announcements/pages/PublicAnnouncementDetailPage";
import type { ContentItem } from "@/features/activities/types/content.types";
import type { ChurchInformation } from "@/features/churchInfo/types/churchInfo.types";
import { settingsService } from "@/features/settings/services/settingsService";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";
import {
  sharedLabels,
  formatPublicDate,
  interpolateShared,
  loginErrorMessage,
} from "@/i18n/sharedLabels";

const mocks = vi.hoisted(() => ({
  church: vi.fn(),
  activities: vi.fn(),
  activity: vi.fn(),
  announcements: vi.fn(),
  announcement: vi.fn(),
  login: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock("@/features/churchInfo/hooks/useChurchInfo", () => ({
  usePublicChurchInformation: mocks.church,
}));
vi.mock("@/features/activities/hooks/useActivities", () => ({
  usePublicActivities: mocks.activities,
  usePublicActivity: mocks.activity,
}));
vi.mock("@/features/announcements/hooks/useAnnouncements", () => ({
  usePublicAnnouncements: mocks.announcements,
  usePublicAnnouncement: mocks.announcement,
}));
const { en, my } = sharedLabels;
const date = "2026-12-01T00:30:00Z";
const item: ContentItem = {
  id: "item-1",
  title: "ဝတ်ပြုခြင်း $&",
  body: "အသင်းတော် အစီအစဉ်",
  status: "PUBLISHED",
  published_by: null,
  published_at: date,
  created_at: date,
  updated_at: date,
  media: [
    {
      id: "image-1",
      category: "IMAGE",
      original_filename: "ဝတ်ပြု.jpg",
      mime_type: "image/jpeg",
      file_size: 1000,
      file_url: "/media/worship.jpg",
      created_at: date,
      updated_at: date,
    },
    {
      id: "pdf-1",
      category: "DOCUMENT",
      original_filename: "အစီအစဉ်.pdf",
      mime_type: "application/pdf",
      file_size: 2000,
      file_url: "/media/programme.pdf",
      created_at: date,
      updated_at: date,
    },
  ],
};
const church: ChurchInformation = {
  church_name: "အသင်းတော် $&",
  description: "Original published description",
  address: "Taunggyi, Myanmar",
  phone: "+959123456789",
  email: "contact@example.com",
  website: "https://example.com",
  service_times: [{ day: "Sunday", time: "09:00" }],
  social_links: [{ platform: "Facebook", url: "https://facebook.com/example" }],
  updated_at: date,
};
const query = <T,>(data: T) => ({
  data,
  isLoading: false,
  isFetching: false,
  isError: false,
  error: null,
  refetch: mocks.refetch,
});
const failed = {
  ...query(undefined),
  isError: true,
  error: {
    isAxiosError: true,
    response: { status: 500, data: { detail: "PRIVATE DEBUG DETAIL" } },
  },
};
function mount(
  children: ReactNode,
  {
    path = "/",
    selector = true,
    auth = {},
  }: {
    path?: string;
    selector?: boolean;
    auth?: Partial<AuthContextValue>;
  } = {},
) {
  return render(
    <AuthContext.Provider
      value={{
        user: null,
        isAuthenticated: false,
        isLoading: false,
        login: mocks.login,
        logout: vi.fn(),
        ...auth,
      }}
    >
      <LanguageProvider>
        <MemoryRouter initialEntries={[path]}>
          {selector && <LanguageSelector />}
          {children}
        </MemoryRouter>
      </LanguageProvider>
    </AuthContext.Provider>,
  );
}
async function switchLanguage(
  user: ReturnType<typeof userEvent.setup>,
  language: "en" | "my",
) {
  const current = language === "my" ? "en" : "my";
  await user.selectOptions(
    screen.getByRole("combobox", {
      name: translations[current].common.language,
    }),
    language,
  );
  expect(
    screen.getByRole("combobox", {
      name: translations[language].common.language,
    }),
  ).toHaveValue(language);
}
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  mocks.church.mockReturnValue(query(church));
  mocks.activities.mockReturnValue(query([item]));
  mocks.activity.mockReturnValue(query(item));
  mocks.announcements.mockReturnValue(
    query({
      count: 1234,
      next: "/next",
      previous: "/previous",
      results: [item],
    }),
  );
  mocks.announcement.mockReturnValue(query(item));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  document.documentElement.lang = "en";
});

describe("Public website and shared bilingual interfaces", () => {
  it("translates Home while preserving published church data and safe links", async () => {
    const user = userEvent.setup();
    mount(<HomePage />);
    await switchLanguage(user, "my");
    expect(
      screen.getByRole("heading", { name: "ယုံကြည်ခြင်း။ မျှော်လင့်ခြင်း။ အသိုင်းအဝိုင်း။" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        interpolateShared(my.welcomeChurch, "churchName", church.church_name),
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText(church.description)).toHaveLength(2);
    expect(screen.getByText("Sunday")).toBeInTheDocument();
    expect(screen.getByText("09:00")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: church.email })).toHaveAttribute(
      "href",
      `mailto:${church.email}`,
    );
    expect(
      screen.getByRole("link", { name: my.viewActivities }),
    ).toHaveAttribute("href", "/public/activities");
  });
  it("localizes Home fallback and suppresses stale published information", async () => {
    const user = userEvent.setup();
    mocks.church.mockReturnValue({ ...query(church), isError: true });
    mount(<HomePage />);
    await switchLanguage(user, "my");
    expect(screen.getByText(my.churchInfoError)).toBeInTheDocument();
    expect(screen.queryByText(church.description)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: church.email }),
    ).not.toBeInTheDocument();
  });
  it("translates activity listing with original titles, filenames, dates and routes", async () => {
    const user = userEvent.setup();
    mount(<PublicActivitiesPage />);
    await switchLanguage(user, "my");
    expect(
      screen.getByRole("heading", { name: my.activities }),
    ).toBeInTheDocument();
    expect(screen.getByText(item.title)).toBeInTheDocument();
    expect(screen.getByText(item.body)).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: item.media[0].original_filename }),
    ).toHaveAttribute("src", item.media[0].file_url);
    expect(
      screen.getByText(formatPublicDate(date, "my-MM", my.dateUnavailable)),
    ).toHaveAttribute("datetime", date);
    expect(screen.getByRole("link", { name: my.readMore })).toHaveAttribute(
      "href",
      `/public/activities/${item.id}`,
    );
  });
  it("translates announcement pagination without resetting the selected page", async () => {
    const user = userEvent.setup();
    mount(<PublicAnnouncementsPage />);
    await user.click(screen.getByRole("button", { name: en.next }));
    await switchLanguage(user, "my");
    expect(mocks.announcements).toHaveBeenLastCalledWith(2);
    expect(
      screen.getByRole("heading", { name: my.announcements }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        my.announcementCount.replace(
          "{count}",
          new Intl.NumberFormat("my-MM").format(1234),
        ),
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: my.previous }));
    expect(mocks.announcements).toHaveBeenLastCalledWith(1);
  });
  it.each(["activities", "announcements"] as const)(
    "translates %s detail while preserving attachments and content",
    async (kind) => {
      const user = userEvent.setup();
      const Detail =
        kind === "activities"
          ? PublicActivityDetailPage
          : PublicAnnouncementDetailPage;
      mount(
        <Routes>
          <Route path={`/public/${kind}/:id`} element={<Detail />} />
        </Routes>,
        { path: `/public/${kind}/${item.id}` },
      );
      await switchLanguage(user, "my");
      expect(
        screen.getByRole("heading", { name: item.title }),
      ).toBeInTheDocument();
      expect(screen.getByText(item.body)).toBeInTheDocument();
      expect(
        screen.getByText(
          interpolateShared(
            my.publishedDate,
            "date",
            formatPublicDate(date, "my-MM", my.dateUnavailable),
          ),
        ),
      ).toHaveAttribute("datetime", date);
      const attachment = screen.getByRole("link", { name: my.openAttachment });
      expect(attachment).toHaveAttribute("href", item.media[1].file_url);
      expect(attachment).toHaveAttribute("rel", "noopener noreferrer");
      expect(
        kind === "activities" ? mocks.activity : mocks.announcement,
      ).toHaveBeenLastCalledWith(item.id);
    },
  );
  it.each(["activities", "announcements"] as const)(
    "localizes %s list errors without exposing unknown server details",
    async (kind) => {
      const user = userEvent.setup();
      (kind === "activities"
        ? mocks.activities
        : mocks.announcements
      ).mockReturnValue(failed);
      mount(
        kind === "activities" ? (
          <PublicActivitiesPage />
        ) : (
          <PublicAnnouncementsPage />
        ),
      );
      await switchLanguage(user, "my");
      expect(screen.getByRole("alert")).toHaveTextContent(
        kind === "activities" ? my.activitiesError : my.announcementsError,
      );
      expect(
        screen.queryByText("PRIVATE DEBUG DETAIL"),
      ).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: my.retry }));
      expect(mocks.refetch).toHaveBeenCalledTimes(1);
    },
  );
  it("localizes unavailable detail, empty list and loading messages", async () => {
    const user = userEvent.setup();
    mocks.activity.mockReturnValue(failed);
    mocks.activities.mockReturnValue(query([]));
    mocks.announcements.mockReturnValue({
      ...query(undefined),
      isLoading: true,
    });
    mount(
      <>
        <PublicActivitiesPage />
        <PublicAnnouncementsPage />
        <Routes>
          <Route path="/:id" element={<PublicActivityDetailPage />} />
        </Routes>
      </>,
      { path: "/missing" },
    );
    await switchLanguage(user, "my");
    expect(screen.getByText(my.noActivities)).toBeInTheDocument();
    expect(screen.getByText(my.loadingAnnouncements)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: my.activityError }),
    ).toBeInTheDocument();
  });
  it("preserves anonymous language on reload without calling account preference APIs", async () => {
    const user = userEvent.setup();
    const get = vi.spyOn(settingsService, "getPreferences");
    const update = vi.spyOn(settingsService, "updateLanguage");
    const first = mount(<HomePage />);
    await switchLanguage(user, "my");
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("my");
    first.unmount();
    mount(<HomePage />);
    expect(
      screen.getByRole("heading", { name: "ယုံကြည်ခြင်း။ မျှော်လင့်ခြင်း။ အသိုင်းအဝိုင်း။" }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("my");
    expect(get).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
  it("switches login language without clearing credentials or password visibility", async () => {
    const user = userEvent.setup();
    mount(<LoginPage />, { selector: false });
    await user.type(
      screen.getByPlaceholderText(en.enterEmail),
      "staff@example.com",
    );
    await user.type(
      screen.getByPlaceholderText(en.enterPassword),
      "Test-password",
    );
    await user.click(screen.getByRole("button", { name: en.showPassword }));
    await switchLanguage(user, "my");
    expect(screen.getByPlaceholderText(my.enterEmail)).toHaveValue(
      "staff@example.com",
    );
    expect(screen.getByPlaceholderText(my.enterPassword)).toHaveValue(
      "Test-password",
    );
    expect(screen.getByPlaceholderText(my.enterPassword)).toHaveAttribute(
      "type",
      "text",
    );
    await user.click(screen.getByRole("button", { name: my.hidePassword }));
    expect(screen.getByPlaceholderText(my.enterPassword)).toHaveAttribute(
      "type",
      "password",
    );
    expect(mocks.login).not.toHaveBeenCalled();
  });
  it("retranslates existing login schema errors", async () => {
    const user = userEvent.setup();
    mount(<LoginPage />, { selector: false });
    const form = screen.getByPlaceholderText(en.enterEmail).closest("form");
    if (!form) throw new Error("Missing login form");
    fireEvent.submit(form);
    expect(await screen.findByText(en.invalidEmail)).toBeInTheDocument();
    expect(screen.getByText(en.passwordRequired)).toBeInTheDocument();
    await switchLanguage(user, "my");
    expect(screen.getByText(my.invalidEmail)).toBeInTheDocument();
    expect(screen.getByText(my.passwordRequired)).toBeInTheDocument();
    expect(mocks.login).not.toHaveBeenCalled();
  });
  it("preserves login payload and retranslates safe credential failure", async () => {
    const user = userEvent.setup();
    mocks.login.mockRejectedValue(failed.error);
    mount(<LoginPage />, { selector: false });
    await user.type(
      screen.getByPlaceholderText(en.enterEmail),
      "staff@example.com",
    );
    await user.type(
      screen.getByPlaceholderText(en.enterPassword),
      "Test-password",
    );
    await user.click(screen.getByRole("button", { name: en.signIn }));
    expect(await screen.findByRole("alert")).toHaveTextContent(en.loginError);
    expect(mocks.login).toHaveBeenCalledWith({
      email: "staff@example.com",
      password: "Test-password",
    });
    await switchLanguage(user, "my");
    expect(screen.getByRole("alert")).toHaveTextContent(my.loginError);
    expect(screen.queryByText("PRIVATE DEBUG DETAIL")).not.toBeInTheDocument();
  });
  it("localizes a login failure arriving after a language switch", async () => {
    const user = userEvent.setup();
    let rejectLogin: (reason: unknown) => void = () => {
      throw new Error("Login not started");
    };
    mocks.login.mockImplementation(
      () =>
        new Promise<never>((_resolve, reject) => {
          rejectLogin = reject;
        }),
    );
    mount(<LoginPage />, { selector: false });
    await user.type(
      screen.getByPlaceholderText(en.enterEmail),
      "staff@example.com",
    );
    await user.type(
      screen.getByPlaceholderText(en.enterPassword),
      "Test-password",
    );
    await user.click(screen.getByRole("button", { name: en.signIn }));
    expect(screen.getByRole("button", { name: en.signingIn })).toBeDisabled();
    await switchLanguage(user, "my");
    expect(screen.getByRole("button", { name: my.signingIn })).toBeDisabled();
    rejectLogin(failed.error);
    expect(await screen.findByRole("alert")).toHaveTextContent(my.loginError);
  });
  it("keeps the existing successful login navigation", async () => {
    const user = userEvent.setup();
    mocks.login.mockResolvedValue({
      id: "staff-1",
      email: "staff@example.com",
      roles: ["PASTOR"],
    });
    mount(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<p>Dashboard test route</p>} />
      </Routes>,
      { selector: false, path: "/login" },
    );
    await switchLanguage(user, "my");
    await user.type(
      screen.getByPlaceholderText(my.enterEmail),
      "staff@example.com",
    );
    await user.type(
      screen.getByPlaceholderText(my.enterPassword),
      "Test-password",
    );
    await user.click(screen.getByRole("button", { name: my.signIn }));
    expect(await screen.findByText("Dashboard test route")).toBeInTheDocument();
  });
  it("localizes forbidden and not-found pages while retaining links", async () => {
    const user = userEvent.setup();
    mount(
      <>
        <ForbiddenPage />
        <NotFoundPage />
      </>,
    );
    await switchLanguage(user, "my");
    expect(
      screen.getByRole("heading", { name: my.forbidden }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: my.notFound }),
    ).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", {
      name: my.returnDashboard,
    }))
      expect(link).toHaveAttribute("href", "/dashboard");
  });
  it("localizes route loading and default spinner without changing custom labels", async () => {
    const user = userEvent.setup();
    mount(
      <>
        <ProtectedRoute />
        <PublicRoute />
        <Spinner />
        <Spinner label="Original custom label" />
      </>,
      { auth: { isLoading: true } },
    );
    await switchLanguage(user, "my");
    expect(screen.getAllByText(my.loadingRoute)).toHaveLength(2);
    expect(screen.getByLabelText(my.loading)).toBeInTheDocument();
    expect(screen.getByLabelText("Original custom label")).toBeInTheDocument();
  });
  it("preserves protected route denial in Burmese", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "my");
    mount(
      <Routes>
        <Route element={<ProtectedRoute allowedRoles={["PASTOR"]} />}>
          <Route path="/private" element={<p>Private test content</p>} />
        </Route>
        <Route path="/forbidden" element={<ForbiddenPage />} />
      </Routes>,
      {
        path: "/private",
        auth: {
          isAuthenticated: true,
          user: {
            id: "zone-user",
            email: "zone@example.com",
            roles: ["ZONE_LEADER"],
          },
        },
      },
    );
    expect(
      await screen.findByRole("heading", { name: my.forbidden }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Private test content")).not.toBeInTheDocument();
  });
  it("keeps paired keys, placeholders and UTC date semantics", () => {
    expect(Object.keys(my).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as (keyof typeof en)[])
      expect(my[key].match(/\{\w+\}/g)?.sort() ?? []).toEqual(
        en[key].match(/\{\w+\}/g)?.sort() ?? [],
      );
    expect(interpolateShared(en.welcomeChurch, "churchName", "$&")).toBe(
      "Welcome to $&",
    );
    expect(formatPublicDate(null, "my-MM", my.dateUnavailable)).toBe(
      my.dateUnavailable,
    );
    expect(formatPublicDate(date, "en", en.dateUnavailable)).toBe(
      new Intl.DateTimeFormat("en", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(date)),
    );
    expect(loginErrorMessage({ isAxiosError: true }, my)).toBe(my.networkError);
    expect(loginErrorMessage(failed.error, my)).toBe(my.loginError);
  });
});
