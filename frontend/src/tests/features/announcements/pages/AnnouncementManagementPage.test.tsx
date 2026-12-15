import { screen, waitFor, within } from "@testing-library/react";
import { renderEnglish as render } from "@/tests/support/renderEnglish";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AnnouncementManagementPage } from "@/features/announcements/pages/AnnouncementManagementPage";

const mocks = vi.hoisted(() => ({
  useManagementAnnouncements: vi.fn(),
  useCreateAnnouncement: vi.fn(),
  useUpdateAnnouncement: vi.fn(),
  usePublishAnnouncement: vi.fn(),
  useArchiveAnnouncement: vi.fn(),
  createMutateAsync: vi.fn(),
  updateMutateAsync: vi.fn(),
  publishMutateAsync: vi.fn(),
  archiveMutateAsync: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock("@/features/announcements/hooks/useAnnouncements", () => ({
  useManagementAnnouncements: mocks.useManagementAnnouncements,
  useCreateAnnouncement: mocks.useCreateAnnouncement,
  useUpdateAnnouncement: mocks.useUpdateAnnouncement,
  usePublishAnnouncement: mocks.usePublishAnnouncement,
  useArchiveAnnouncement: mocks.useArchiveAnnouncement,
}));

vi.mock("@/features/content/components/ContentForm", () => ({
  ContentForm: ({
    initialValues,
    submitLabel,
    onSubmit,
    onCancel,
    errorMessage,
    mediaParent,
  }: {
    initialValues?: { title: string; body: string };
    submitLabel: string;
    onSubmit: (values: { title: string; body: string }) => Promise<void>;
    onCancel: () => void;
    errorMessage?: string;
    mediaParent?: {
      type: "activity" | "announcement";
      id: string;
      isDraft: boolean;
    };
  }) => (
    <div>
      <p>Content form</p>

      <p>{initialValues?.title ?? "New announcement"}</p>

      {mediaParent && (
        <p data-testid="media-parent">
          {mediaParent.type}:{mediaParent.id}:{String(mediaParent.isDraft)}
        </p>
      )}

      {errorMessage && <p role="alert">{errorMessage}</p>}

      <button
        onClick={() =>
          void onSubmit({
            title: "Updated church announcement",
            body: "Updated announcement content",
          })
        }
      >
        {submitLabel}
      </button>

      <button onClick={onCancel}>Cancel form</button>
    </div>
  ),
}));

const announcements = [
  {
    id: "announcement-1",
    title: "Sunday Worship Service",
    body: "Join us for our Sunday worship service.",
    status: "DRAFT" as const,
    published_by: null,
    published_at: null,
    media: [],
    created_at: "2026-11-20T10:00:00Z",
    updated_at: "2026-11-25T10:00:00Z",
  },
  {
    id: "announcement-2",
    title: "Christmas Celebration",
    body: "Our annual Christmas celebration.",
    status: "PUBLISHED" as const,
    published_by: "user-1",
    published_at: "2026-11-22T10:00:00Z",
    media: [],
    created_at: "2026-11-20T10:00:00Z",
    updated_at: "2026-11-26T10:00:00Z",
  },
  {
    id: "announcement-3",
    title: "Old Announcement",
    body: "Archived announcement.",
    status: "ARCHIVED" as const,
    published_by: null,
    published_at: null,
    media: [],
    created_at: "2026-11-20T10:00:00Z",
    updated_at: "2026-11-27T10:00:00Z",
  },
];

const queryState: {
  data: {
    count: number;
    next: string | null;
    previous: string | null;
    results: typeof announcements;
  };
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: Error | null;
  refetch: typeof mocks.refetch;
} = {
  data: {
    count: 3,
    next: null,
    previous: null,
    results: announcements,
  },
  isLoading: false,
  isFetching: false,
  isError: false,
  error: null,
  refetch: mocks.refetch,
};

function renderPage() {
  return render(<AnnouncementManagementPage />);
}

describe("AnnouncementManagementPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, "confirm").mockReturnValue(true);

    queryState.data = {
      count: 3,
      next: null,
      previous: null,
      results: announcements,
    };

    queryState.isLoading = false;
    queryState.isFetching = false;
    queryState.isError = false;
    queryState.error = null;

    mocks.useManagementAnnouncements.mockImplementation(() => queryState);

    mocks.useCreateAnnouncement.mockReturnValue({
      mutateAsync: mocks.createMutateAsync,
      isPending: false,
      isError: false,
      error: null,
    });

    mocks.useUpdateAnnouncement.mockReturnValue({
      mutateAsync: mocks.updateMutateAsync,
      isPending: false,
      isError: false,
      error: null,
    });

    mocks.usePublishAnnouncement.mockReturnValue({
      mutateAsync: mocks.publishMutateAsync,
      isPending: false,
      isError: false,
      error: null,
    });

    mocks.useArchiveAnnouncement.mockReturnValue({
      mutateAsync: mocks.archiveMutateAsync,
      isPending: false,
      isError: false,
      error: null,
    });

    mocks.createMutateAsync.mockResolvedValue({
      id: "announcement-new",
      title: "Updated church announcement",
      body: "Updated announcement content",
      status: "DRAFT",
      published_by: null,
      published_at: null,
      media: [],
      created_at: "2026-12-03T08:00:00Z",
      updated_at: "2026-12-03T08:00:00Z",
    });

    mocks.updateMutateAsync.mockResolvedValue({});
    mocks.publishMutateAsync.mockResolvedValue({});
    mocks.archiveMutateAsync.mockResolvedValue({});
  });

  it("renders announcements and their statuses", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { name: "Announcement Management" }),
    ).toBeInTheDocument();

    expect(screen.getByText("3 announcements found")).toBeInTheDocument();
    expect(screen.getByText("Sunday Worship Service")).toBeInTheDocument();
    expect(screen.getByText("Christmas Celebration")).toBeInTheDocument();
    expect(screen.getByText("Old Announcement")).toBeInTheDocument();

    expect(screen.getByText("Draft")).toBeInTheDocument();
    expect(screen.getByText("Published")).toBeInTheDocument();
    expect(screen.getByText("Archived")).toBeInTheDocument();
  });

  it("retains all announcement directory columns and row actions in the compact layout", () => {
    renderPage();

    const table = screen.getByRole("table", { name: "Announcements" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual(["Title", "Status", "Updated", "Actions"]);
    const draft = within(table).getByRole("row", {
      name: /Sunday Worship Service/,
    });
    expect(
      within(draft).getByRole("button", { name: "Edit" }),
    ).toBeInTheDocument();
    expect(
      within(draft).getByRole("button", { name: "Publish" }),
    ).toBeInTheDocument();
    expect(
      within(draft).getByRole("button", { name: "Archive" }),
    ).toBeInTheDocument();
  });

  it("shows the loading state", () => {
    queryState.isLoading = true;
    queryState.data = null as never;

    renderPage();

    expect(screen.getByText("Loading announcements")).toBeInTheDocument();
  });

  it("shows an error and allows retrying", async () => {
    const user = userEvent.setup();

    queryState.isError = true;
    queryState.error = new Error("Unable to load announcements.");

    renderPage();

    expect(
      screen.getByText("Unable to load announcements."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("shows an empty state", () => {
    queryState.data = {
      count: 0,
      next: null,
      previous: null,
      results: [],
    };

    renderPage();

    expect(screen.getByText("No announcements found")).toBeInTheDocument();
  });

  it("opens and closes the creation form", async () => {
    const user = userEvent.setup();

    renderPage();

    await user.click(
      screen.getByRole("button", { name: "Create announcement" }),
    );

    expect(screen.getByText("Content form")).toBeInTheDocument();
    expect(screen.getByText("New announcement")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel form" }));

    expect(screen.queryByText("Content form")).not.toBeInTheDocument();
  });

  it("creates an announcement, returns to page one, and opens media management", async () => {
    const user = userEvent.setup();

    renderPage();

    await user.click(
      screen.getByRole("button", { name: "Create announcement" }),
    );

    await user.click(screen.getByRole("button", { name: "Create draft" }));

    await waitFor(() => {
      expect(mocks.createMutateAsync).toHaveBeenCalledWith({
        title: "Updated church announcement",
        body: "Updated announcement content",
      });
    });

    expect(screen.getByText("Content form")).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Save changes" }),
    ).toBeInTheDocument();

    expect(screen.getByTestId("media-parent")).toHaveTextContent(
      "announcement:announcement-new:true",
    );
  });

  it("opens the selected announcement for editing", async () => {
    const user = userEvent.setup();

    renderPage();

    const row = screen.getByText("Sunday Worship Service").closest("tr");

    expect(row).not.toBeNull();

    await user.click(
      within(row as HTMLElement).getByRole("button", { name: "Edit" }),
    );

    expect(screen.getByText("Content form")).toBeInTheDocument();

    expect(screen.getAllByText("Sunday Worship Service")).toHaveLength(2);
  });

  it("updates an existing announcement", async () => {
    const user = userEvent.setup();

    renderPage();

    const row = screen.getByText("Sunday Worship Service").closest("tr");

    expect(row).not.toBeNull();

    await user.click(
      within(row as HTMLElement).getByRole("button", { name: "Edit" }),
    );

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(mocks.updateMutateAsync).toHaveBeenCalledWith({
        id: "announcement-1",
        payload: {
          title: "Updated church announcement",
          body: "Updated announcement content",
        },
      });
    });
  });

  it("publishes a draft after confirmation", async () => {
    const user = userEvent.setup();

    renderPage();

    const row = screen.getByText("Sunday Worship Service").closest("tr");

    expect(row).not.toBeNull();

    await user.click(
      within(row as HTMLElement).getByRole("button", { name: "Publish" }),
    );

    expect(window.confirm).toHaveBeenCalledWith(
      'Publish "Sunday Worship Service"?',
    );

    expect(mocks.publishMutateAsync).toHaveBeenCalledWith("announcement-1");
  });

  it("does not publish when confirmation is cancelled", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);

    const user = userEvent.setup();

    renderPage();

    const row = screen.getByText("Sunday Worship Service").closest("tr");

    expect(row).not.toBeNull();

    await user.click(
      within(row as HTMLElement).getByRole("button", { name: "Publish" }),
    );

    expect(mocks.publishMutateAsync).not.toHaveBeenCalled();
  });

  it("archives an announcement after confirmation", async () => {
    const user = userEvent.setup();

    renderPage();

    const row = screen.getByText("Sunday Worship Service").closest("tr");

    expect(row).not.toBeNull();

    await user.click(
      within(row as HTMLElement).getByRole("button", { name: "Archive" }),
    );

    expect(window.confirm).toHaveBeenCalledWith(
      'Archive "Sunday Worship Service"?',
    );

    expect(mocks.archiveMutateAsync).toHaveBeenCalledWith("announcement-1");
  });

  it("does not show edit or publish actions for archived announcements", () => {
    renderPage();

    const row = screen.getByText("Old Announcement").closest("tr");

    expect(row).not.toBeNull();

    expect(
      within(row as HTMLElement).queryByRole("button", { name: "Edit" }),
    ).not.toBeInTheDocument();

    expect(
      within(row as HTMLElement).queryByRole("button", { name: "Publish" }),
    ).not.toBeInTheDocument();
  });

  it("displays pagination and requests the next page", async () => {
    queryState.data = {
      count: 45,
      next: "http://localhost/api/v1/announcements/manage/?page=2",
      previous: null,
      results: announcements,
    };

    const user = userEvent.setup();

    renderPage();

    expect(screen.getByText(/Page 1 of 3/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(mocks.useManagementAnnouncements).toHaveBeenCalledWith(2);
  });

  it("disables the previous button on the first page", () => {
    renderPage();

    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  });
});
