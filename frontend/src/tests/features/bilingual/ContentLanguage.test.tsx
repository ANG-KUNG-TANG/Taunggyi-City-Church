import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext } from "@/auth/AuthContext";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { ProtectedRoute } from "@/app/ProtectedRoute";
import { ROLE_ACCESS } from "@/permissions/roleAccess";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { settingsService } from "@/features/settings/services/settingsService";
import { ActivityManagementPage } from "@/features/activities/pages/ActivityManagementPage";
import { AnnouncementManagementPage } from "@/features/announcements/pages/AnnouncementManagementPage";
import { ContentForm } from "@/features/content/components/ContentForm";
import { ContentMediaManager } from "@/features/content/components/ContentMediaManager";
import {
  contentLabels,
  contentErrorMessage,
  formatContentMessage,
  formatContentDate,
  formatContentFileSize,
} from "@/features/content/i18n/contentLabels";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY, translations } from "@/i18n/config";

const mocks = vi.hoisted(() => ({
  activities: vi.fn(),
  announcements: vi.fn(),
  media: vi.fn(),
  createActivity: vi.fn(),
  updateActivity: vi.fn(),
  publishActivity: vi.fn(),
  archiveActivity: vi.fn(),
  createAnnouncement: vi.fn(),
  updateAnnouncement: vi.fn(),
  publishAnnouncement: vi.fn(),
  archiveAnnouncement: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  download: vi.fn(),
}));
const mutation = (mutateAsync: ReturnType<typeof vi.fn>) => ({
  mutateAsync,
  isPending: false,
  isError: false,
  error: null,
});
vi.mock("@/features/activities/hooks/useActivities", () => ({
  useManagementActivities: mocks.activities,
  useCreateActivity: () => mutation(mocks.createActivity),
  useUpdateActivity: () => mutation(mocks.updateActivity),
  usePublishActivity: () => mutation(mocks.publishActivity),
  useArchiveActivity: () => mutation(mocks.archiveActivity),
}));
vi.mock("@/features/announcements/hooks/useAnnouncements", () => ({
  useManagementAnnouncements: mocks.announcements,
  useCreateAnnouncement: () => mutation(mocks.createAnnouncement),
  useUpdateAnnouncement: () => mutation(mocks.updateAnnouncement),
  usePublishAnnouncement: () => mutation(mocks.publishAnnouncement),
  useArchiveAnnouncement: () => mutation(mocks.archiveAnnouncement),
}));
vi.mock("@/features/content/hook/useContentMedia", () => ({
  useContentMedia: mocks.media,
  useUploadContentMedia: () => mutation(mocks.upload),
  useDeleteContentMedia: () => mutation(mocks.remove),
}));
vi.mock("@/features/content/services/contentMediaService", () => ({
  contentMediaService: { downloadMedia: mocks.download },
}));

const en = contentLabels.en;
const my = contentLabels.my;
const stamp = "2026-11-25T10:00:00Z";
const draft = {
  id: "content-1",
  title: "ဝတ်ပြုခြင်း",
  body: "အသင်းတော် အစီအစဉ်",
  status: "DRAFT",
  published_by: null,
  published_at: null,
  media: [],
  created_at: stamp,
  updated_at: stamp,
};
const archived = {
  ...draft,
  id: "content-2",
  title: "Archived record",
  status: "ARCHIVED",
};
const media = {
  id: "media-1",
  original_filename: "အစီအစဉ်.pdf",
  category: "DOCUMENT",
  file_size: 1024,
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
const announcementData = (count = 2) => ({
  count,
  next: null,
  previous: null,
  results: [draft, archived],
});
const backendError = (message: string, status = 400) => ({
  isAxiosError: true,
  response: { status, data: { detail: message } },
});

function mount(children: ReactNode, role = "PASTOR", path = "/activities") {
  vi.spyOn(settingsService, "getPreferences").mockResolvedValue({
    preferred_language: "en",
  });
  vi.spyOn(settingsService, "updateLanguage").mockImplementation(
    async (language) => ({ preferred_language: language }),
  );
  return render(
    <AuthContext.Provider
      value={{
        user: {
          id: "content-reviewer",
          email: "reviewer@example.com",
          roles: [role],
        },
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <LanguageProvider
        accountId="content-reviewer"
        sessionVersion={getAuthSessionVersion()}
      >
        <LanguageSelector />
        <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
      </LanguageProvider>
    </AuthContext.Provider>,
  );
}
function protectedPages() {
  return (
    <Routes>
      <Route element={<ProtectedRoute allowedRoles={ROLE_ACCESS.activities} />}>
        <Route path="/activities" element={<ActivityManagementPage />} />
      </Route>
      <Route
        element={<ProtectedRoute allowedRoles={ROLE_ACCESS.announcements} />}
      >
        <Route path="/announcements" element={<AnnouncementManagementPage />} />
      </Route>
      <Route path="/forbidden" element={<p>Forbidden test route</p>} />
    </Routes>
  );
}
async function switchLanguage(
  user: ReturnType<typeof userEvent.setup>,
  language: "en" | "my",
) {
  const current = language === "my" ? "en" : "my";
  const selector = screen.getByRole("combobox", {
    name: translations[current].common.language,
  });
  await waitFor(() => expect(selector).toBeEnabled());
  await user.selectOptions(selector, language);
  expect(
    await screen.findByRole("combobox", {
      name: translations[language].common.language,
    }),
  ).toHaveValue(language);
  expect(settingsService.updateLanguage).toHaveBeenCalledWith(
    language,
    getAuthSessionVersion(),
    expect.any(AbortSignal),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  mocks.activities.mockReturnValue(query([draft, archived]));
  mocks.announcements.mockReturnValue(query(announcementData()));
  mocks.media.mockReturnValue(query([media]));
  for (const fn of [
    mocks.createActivity,
    mocks.updateActivity,
    mocks.publishActivity,
    mocks.archiveActivity,
    mocks.createAnnouncement,
    mocks.updateAnnouncement,
    mocks.publishAnnouncement,
    mocks.archiveAnnouncement,
  ])
    fn.mockResolvedValue(draft);
  mocks.upload.mockResolvedValue(media);
  mocks.remove.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

describe("Bilingual content management", () => {
  it.each(["PASTOR", "ADMINISTRATOR"])(
    "translates Activities for %s",
    async (role) => {
      const user = userEvent.setup();
      mount(protectedPages(), role);
      expect(
        screen.getByRole("heading", { name: en.activityManagement }),
      ).toBeInTheDocument();
      await switchLanguage(user, "my");
      expect(
        screen.getByRole("heading", { name: my.activityManagement }),
      ).toBeInTheDocument();
      expect(screen.getByText(my.draft)).toBeInTheDocument();
      expect(screen.getByText(draft.title)).toBeInTheDocument();
      const draftRow = screen.getByText(draft.title).closest("tr");
      const archivedRow = screen.getByText(archived.title).closest("tr");

      expect(draftRow).not.toBeNull();
      expect(archivedRow).not.toBeNull();

      expect(
        within(draftRow as HTMLElement).getByText(draft.body),
      ).toBeInTheDocument();

      expect(
        within(archivedRow as HTMLElement).getByText(archived.body),
      ).toBeInTheDocument();
      expect(
        screen.getAllByText(formatContentDate(stamp, "my-MM"), {
          selector: "td",
        }),
      ).toHaveLength(2);
    },
  );
  it.each(["PASTOR", "ADMINISTRATOR"])(
    "translates Announcements for %s",
    async (role) => {
      const user = userEvent.setup();
      mount(protectedPages(), role, "/announcements");
      await switchLanguage(user, "my");
      expect(
        screen.getByRole("heading", { name: my.announcementManagement }),
      ).toBeInTheDocument();
      expect(screen.getByText(my.archived)).toBeInTheDocument();
      expect(screen.getByText(draft.title)).toBeInTheDocument();
      expect(
        within(
          screen.getByText(archived.title).closest("tr") as HTMLElement,
        ).queryByRole("button", { name: my.edit }),
      ).not.toBeInTheDocument();
    },
  );
  it.each(["/activities", "/announcements"])(
    "does not grant Zone Leaders access to %s",
    async (path) => {
      mount(protectedPages(), "ZONE_LEADER", path);
      expect(
        await screen.findByText("Forbidden test route"),
      ).toBeInTheDocument();
      expect(mocks.activities).not.toHaveBeenCalled();
      expect(mocks.announcements).not.toHaveBeenCalled();
    },
  );
  it("translates existing validation errors and preserves Unicode content during switching and submission", async () => {
    const user = userEvent.setup();
    const submit = vi.fn().mockResolvedValue(undefined);
    mount(
      <ContentForm
        submitLabel="Submit test draft"
        isSubmitting={false}
        onSubmit={submit}
        onCancel={vi.fn()}
      />,
    );
    await user.type(screen.getByPlaceholderText(en.enterTitle), " ");
    await user.click(screen.getByRole("button", { name: "Submit test draft" }));
    expect(await screen.findByText(en.titleRequired)).toBeInTheDocument();
    expect(screen.getByText(en.bodyRequired)).toBeInTheDocument();
    await switchLanguage(user, "my");
    expect(screen.getByText(my.titleRequired)).toBeInTheDocument();
    expect(screen.getByText(my.bodyRequired)).toBeInTheDocument();
    await user.clear(screen.getByPlaceholderText(my.enterTitle));
    await user.type(screen.getByPlaceholderText(my.enterTitle), draft.title);
    await user.type(screen.getByPlaceholderText(my.enterBody), draft.body);
    await switchLanguage(user, "en");
    expect(screen.getByPlaceholderText(en.enterTitle)).toHaveValue(draft.title);
    expect(screen.getByPlaceholderText(en.enterBody)).toHaveValue(draft.body);
    await user.click(screen.getByRole("button", { name: "Submit test draft" }));
    await waitFor(() =>
      expect(submit.mock.calls[0]?.[0]).toEqual({
        title: draft.title,
        body: draft.body,
      }),
    );
  });
  it("localizes publication and archive confirmations without changing IDs", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    mount(<ActivityManagementPage />);
    await switchLanguage(user, "my");
    const row = within(
      screen.getByText(draft.title).closest("tr") as HTMLElement,
    );
    await user.click(row.getByRole("button", { name: my.publish }));
    expect(confirm).toHaveBeenCalledWith(
      formatContentMessage(my.publishConfirm, { title: draft.title }, "my-MM"),
    );
    expect(mocks.publishActivity).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    await user.click(row.getByRole("button", { name: my.publish }));
    expect(mocks.publishActivity).toHaveBeenCalledWith(draft.id);
    await user.click(row.getByRole("button", { name: my.archive }));
    expect(confirm).toHaveBeenLastCalledWith(
      formatContentMessage(my.archiveConfirm, { title: draft.title }, "my-MM"),
    );
    expect(mocks.archiveActivity).toHaveBeenCalledWith(draft.id);
  });
  it("preserves the announcement page and localizes counts", async () => {
    const user = userEvent.setup();
    mocks.announcements.mockReturnValue(query(announcementData(45)));
    mount(<AnnouncementManagementPage />);
    await user.click(screen.getByRole("button", { name: en.next }));
    expect(mocks.announcements).toHaveBeenLastCalledWith(2);
    await switchLanguage(user, "my");
    expect(
      screen.getByText(
        formatContentMessage(
          my.announcementPage,
          { page: 2, total: 3, count: 45 },
          "my-MM",
        ),
      ),
    ).toBeInTheDocument();
    expect(mocks.announcements).toHaveBeenLastCalledWith(2);
  });
  it("localizes file validation errors and retains them across language switching", async () => {
    const user = userEvent.setup();
    mount(
      <ContentMediaManager parentType="activity" parentId={draft.id} isDraft />,
    );
    fireEvent.change(screen.getByLabelText(en.chooseFile), {
      target: { files: [new File(["abc"], "bad.txt", { type: "text/plain" })] },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(en.unsupportedFile);
    await switchLanguage(user, "my");
    expect(screen.getByRole("alert")).toHaveTextContent(my.unsupportedFile);
    const input = screen.getByLabelText(my.chooseFile);
    fireEvent.change(input, {
      target: {
        files: [new File([], "empty.pdf", { type: "application/pdf" })],
      },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(my.emptyFile);
    const oversized = new File(["pdf"], "large.pdf", {
      type: "application/pdf",
    });
    Object.defineProperty(oversized, "size", { value: 20 * 1024 * 1024 + 1 });
    fireEvent.change(input, { target: { files: [oversized] } });
    expect(screen.getByRole("alert")).toHaveTextContent(my.documentTooLarge);
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it("preserves file bytes, filenames and attachment IDs for draft upload and deletion", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    mount(
      <ContentMediaManager
        parentType="announcement"
        parentId={draft.id}
        isDraft
      />,
    );
    await switchLanguage(user, "my");
    const file = new File(["pdf"], media.original_filename, {
      type: "application/pdf",
    });
    fireEvent.change(screen.getByLabelText(my.chooseFile), {
      target: { files: [file] },
    });
    expect(mocks.upload).toHaveBeenCalledWith(file);
    expect(
      screen.getByRole("button", { name: media.original_filename }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `${my.document} · ${formatContentFileSize(media.file_size, "my-MM")}`,
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: my.delete }));
    expect(confirm).toHaveBeenCalledWith(my.deleteConfirm);
    expect(mocks.remove).toHaveBeenCalledWith(media.id);
  });
  it("retranslates an asynchronous upload failure", async () => {
    const user = userEvent.setup();
    mocks.upload.mockRejectedValueOnce(new Error("test failure"));
    mount(
      <ContentMediaManager parentType="activity" parentId={draft.id} isDraft />,
    );
    fireEvent.change(screen.getByLabelText(en.chooseFile), {
      target: {
        files: [new File(["pdf"], "test.pdf", { type: "application/pdf" })],
      },
    });
    expect(await screen.findByText(en.uploadError)).toBeInTheDocument();
    await switchLanguage(user, "my");
    expect(screen.getByRole("alert")).toHaveTextContent(my.uploadError);
  });
  it("does not expose media mutation controls for non-draft content", async () => {
    const user = userEvent.setup();
    mount(
      <ContentMediaManager
        parentType="activity"
        parentId={draft.id}
        isDraft={false}
      />,
    );
    await switchLanguage(user, "my");
    expect(screen.queryByLabelText(my.chooseFile)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: my.delete }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: media.original_filename }),
    ).toBeInTheDocument();
  });
  it("keeps paired translation keys, placeholders, exact titles and safe errors", () => {
    expect(Object.keys(my).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(my[key].match(/\{\w+\}/g)?.sort() ?? []).toEqual(
        en[key].match(/\{\w+\}/g)?.sort() ?? [],
      );
    }
    expect(
      formatContentMessage(en.publishConfirm, { title: "{title} $&" }, "en"),
    ).toBe('Publish "{title} $&"?');
    expect(
      contentErrorMessage(
        backendError(en.archiveActivityEdit),
        my.actionError,
        "my",
      ),
    ).toBe(my.archiveActivityEdit);
    expect(
      contentErrorMessage(
        backendError("Unexpected internal details"),
        my.actionError,
        "my",
      ),
    ).toBe(my.actionError);
    expect(formatContentDate("invalid", "my-MM")).toBe("—");
  });
});
