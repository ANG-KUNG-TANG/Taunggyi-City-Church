import { screen, waitFor, within } from "@testing-library/react";
import { renderEnglish as render } from "@/tests/support/renderEnglish";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActivityManagementPage } from "@/features/activities/pages/ActivityManagementPage";

const mocks = vi.hoisted(() => ({
  useManagementActivities: vi.fn(),
  useCreateActivity: vi.fn(),
  useUpdateActivity: vi.fn(),
  usePublishActivity: vi.fn(),
  useArchiveActivity: vi.fn(),
  createMutateAsync: vi.fn(),
  updateMutateAsync: vi.fn(),
  publishMutateAsync: vi.fn(),
  archiveMutateAsync: vi.fn(),
}));

vi.mock("@/features/activities/hooks/useActivities", () => ({
  useManagementActivities: mocks.useManagementActivities,
  useCreateActivity: mocks.useCreateActivity,
  useUpdateActivity: mocks.useUpdateActivity,
  usePublishActivity: mocks.usePublishActivity,
  useArchiveActivity: mocks.useArchiveActivity,
}));

vi.mock("@/features/content/components/ContentForm", () => ({
  ContentForm: ({
    initialValues,
    submitLabel,
    onSubmit,
    onCancel,
    mediaParent,
  }: {
    initialValues?: { title: string; body: string };
    submitLabel: string;
    onSubmit: (values: { title: string; body: string }) => Promise<void>;
    onCancel: () => void;
    mediaParent?: {
      type: "activity" | "announcement";
      id: string;
      isDraft: boolean;
    };
  }) => (
    <div>
      <p>Content form</p>
      {initialValues && <p>{initialValues.title}</p>}

      {mediaParent && (
        <p data-testid="media-parent">
          {mediaParent.type}:{mediaParent.id}:{String(mediaParent.isDraft)}
        </p>
      )}

      <button
        onClick={() =>
          void onSubmit({
            title: "New Church Activity",
            body: "Activity description",
          })
        }
      >
        {submitLabel}
      </button>

      <button onClick={onCancel}>Cancel form</button>
    </div>
  ),
}));

const activities = [
  {
    id: "activity-1",
    title: "Sunday Worship Service",
    body: "Weekly worship gathering",
    status: "DRAFT",
    published_by: null,
    published_at: null,
    media: [],
    created_at: "2026-12-01T08:00:00Z",
    updated_at: "2026-12-02T08:00:00Z",
  },
  {
    id: "activity-2",
    title: "Christmas Celebration",
    body: "Annual Christmas gathering",
    status: "PUBLISHED",
    published_by: "pastor-1",
    published_at: "2026-12-01T08:00:00Z",
    media: [],
    created_at: "2026-11-28T08:00:00Z",
    updated_at: "2026-12-01T08:00:00Z",
  },
  {
    id: "activity-3",
    title: "Old Youth Event",
    body: "Archived activity",
    status: "ARCHIVED",
    published_by: null,
    published_at: null,
    media: [],
    created_at: "2026-11-20T08:00:00Z",
    updated_at: "2026-11-25T08:00:00Z",
  },
];

const queryState = {
  data: activities,
  isLoading: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
};

const mutationState = (mutateAsync: typeof vi.fn) => ({
  mutateAsync,
  isPending: false,
  isError: false,
  error: null,
});

describe("ActivityManagementPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );

    mocks.useManagementActivities.mockReturnValue(queryState);

    mocks.useCreateActivity.mockReturnValue(
      mutationState(mocks.createMutateAsync),
    );

    mocks.useUpdateActivity.mockReturnValue(
      mutationState(mocks.updateMutateAsync),
    );

    mocks.usePublishActivity.mockReturnValue(
      mutationState(mocks.publishMutateAsync),
    );

    mocks.useArchiveActivity.mockReturnValue(
      mutationState(mocks.archiveMutateAsync),
    );

    mocks.createMutateAsync.mockResolvedValue({
      id: "activity-new",
      title: "New Church Activity",
      body: "Activity description",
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

  it("renders activities and their statuses", () => {
    render(<ActivityManagementPage />);

    expect(screen.getByText("Activity Management")).toBeInTheDocument();
    expect(screen.getByText("3 activities found")).toBeInTheDocument();
    expect(screen.getByText("Sunday Worship Service")).toBeInTheDocument();
    expect(screen.getByText("Christmas Celebration")).toBeInTheDocument();
    expect(screen.getByText("Old Youth Event")).toBeInTheDocument();

    expect(screen.getByText("Draft")).toBeInTheDocument();
    expect(screen.getByText("Published")).toBeInTheDocument();
    expect(screen.getByText("Archived")).toBeInTheDocument();
  });

  it("retains all activity directory columns and row actions in the compact layout", () => {
    render(<ActivityManagementPage />);

    const table = screen.getByRole("table", { name: "Activities" });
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
    mocks.useManagementActivities.mockReturnValue({
      ...queryState,
      data: undefined,
      isLoading: true,
    });

    render(<ActivityManagementPage />);

    expect(screen.getByText("Loading activities")).toBeInTheDocument();
  });

  it("shows an error and allows retrying", async () => {
    const user = userEvent.setup();

    mocks.useManagementActivities.mockReturnValue({
      ...queryState,
      data: undefined,
      isError: true,
      error: new Error("Unable to load activities"),
    });

    render(<ActivityManagementPage />);

    expect(screen.getByRole("alert")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(queryState.refetch).toHaveBeenCalled();
  });

  it("shows an empty state", () => {
    mocks.useManagementActivities.mockReturnValue({
      ...queryState,
      data: [],
    });

    render(<ActivityManagementPage />);

    expect(screen.getByText("No activities found")).toBeInTheDocument();

    expect(
      screen.getByText("Create your first activity to get started."),
    ).toBeInTheDocument();
  });

  it("opens and closes the creation form", async () => {
    const user = userEvent.setup();

    render(<ActivityManagementPage />);

    await user.click(screen.getByRole("button", { name: "Create activity" }));

    expect(screen.getByText("Content form")).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Create draft" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel form" }));

    expect(screen.queryByText("Content form")).not.toBeInTheDocument();
  });

  it("creates an activity and opens media management for the saved draft", async () => {
    const user = userEvent.setup();

    render(<ActivityManagementPage />);

    await user.click(screen.getByRole("button", { name: "Create activity" }));

    await user.click(screen.getByRole("button", { name: "Create draft" }));

    await waitFor(() => {
      expect(mocks.createMutateAsync).toHaveBeenCalledWith({
        title: "New Church Activity",
        body: "Activity description",
      });
    });

    expect(screen.getByText("Content form")).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Save changes" }),
    ).toBeInTheDocument();

    expect(screen.getByTestId("media-parent")).toHaveTextContent(
      "activity:activity-new:true",
    );
  });

  it("opens the selected activity for editing", async () => {
    const user = userEvent.setup();

    render(<ActivityManagementPage />);

    const row = screen.getByText("Sunday Worship Service").closest("tr");

    expect(row).not.toBeNull();

    await user.click(
      within(row as HTMLElement).getByRole("button", { name: "Edit" }),
    );

    expect(screen.getByText("Content form")).toBeInTheDocument();

    expect(screen.getAllByText("Sunday Worship Service")).toHaveLength(2);
  });

  it("updates an existing activity", async () => {
    const user = userEvent.setup();

    render(<ActivityManagementPage />);

    const row = screen.getByText("Sunday Worship Service").closest("tr");

    expect(row).not.toBeNull();

    await user.click(
      within(row as HTMLElement).getByRole("button", { name: "Edit" }),
    );

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(mocks.updateMutateAsync).toHaveBeenCalledWith({
        id: "activity-1",
        payload: {
          title: "New Church Activity",
          body: "Activity description",
        },
      });
    });
  });

  it("publishes a draft after confirmation", async () => {
    const user = userEvent.setup();

    render(<ActivityManagementPage />);

    const row = screen.getByText("Sunday Worship Service").closest("tr");

    expect(row).not.toBeNull();

    await user.click(
      within(row as HTMLElement).getByRole("button", { name: "Publish" }),
    );

    expect(window.confirm).toHaveBeenCalledWith(
      'Publish "Sunday Worship Service"?',
    );

    expect(mocks.publishMutateAsync).toHaveBeenCalledWith("activity-1");
  });

  it("does not publish when confirmation is cancelled", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => false),
    );

    const user = userEvent.setup();

    render(<ActivityManagementPage />);

    const row = screen.getByText("Sunday Worship Service").closest("tr");

    expect(row).not.toBeNull();

    await user.click(
      within(row as HTMLElement).getByRole("button", { name: "Publish" }),
    );

    expect(mocks.publishMutateAsync).not.toHaveBeenCalled();
  });

  it("archives an activity after confirmation", async () => {
    const user = userEvent.setup();

    render(<ActivityManagementPage />);

    const row = screen.getByText("Sunday Worship Service").closest("tr");

    expect(row).not.toBeNull();

    await user.click(
      within(row as HTMLElement).getByRole("button", { name: "Archive" }),
    );

    expect(window.confirm).toHaveBeenCalledWith(
      'Archive "Sunday Worship Service"?',
    );

    expect(mocks.archiveMutateAsync).toHaveBeenCalledWith("activity-1");
  });

  it("does not archive when confirmation is cancelled", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => false),
    );

    const user = userEvent.setup();

    render(<ActivityManagementPage />);

    const row = screen.getByText("Sunday Worship Service").closest("tr");

    expect(row).not.toBeNull();

    await user.click(
      within(row as HTMLElement).getByRole("button", { name: "Archive" }),
    );

    expect(mocks.archiveMutateAsync).not.toHaveBeenCalled();
  });

  it("does not show edit, publish, or archive actions for archived activities", () => {
    render(<ActivityManagementPage />);

    const row = screen.getByText("Old Youth Event").closest("tr");

    expect(row).not.toBeNull();

    expect(
      within(row as HTMLElement).queryByRole("button", { name: "Edit" }),
    ).not.toBeInTheDocument();

    expect(
      within(row as HTMLElement).queryByRole("button", { name: "Publish" }),
    ).not.toBeInTheDocument();

    expect(
      within(row as HTMLElement).queryByRole("button", { name: "Archive" }),
    ).not.toBeInTheDocument();
  });

  it("does not show a publish action for already published activities", () => {
    render(<ActivityManagementPage />);

    const row = screen.getByText("Christmas Celebration").closest("tr");

    expect(row).not.toBeNull();

    expect(
      within(row as HTMLElement).queryByRole("button", { name: "Publish" }),
    ).not.toBeInTheDocument();
  });
});
