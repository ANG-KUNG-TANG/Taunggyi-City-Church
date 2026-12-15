import { screen } from "@testing-library/react";
import { renderEnglish } from "@/tests/support/renderEnglish";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PublicActivityDetailPage } from "@/features/activities/pages/PublicActivityDetailPage";

const mocks = vi.hoisted(() => ({
  usePublicActivity: vi.fn(),
  refetch: vi.fn(),
}));

const activity = {
  id: "activity-1",
  title: "Christmas Celebration",
  body: "Join our annual Christmas celebration.",
  status: "PUBLISHED",
  published_by: "pastor-1",
  published_at: "2026-12-01T08:00:00Z",
  media: [
    {
      id: "media-1",
      mime_type: "image/jpeg",
      original_filename: "celebration.jpg",
      file_url: "/media/celebration.jpg",
    },
    {
      id: "media-2",
      mime_type: "application/pdf",
      original_filename: "programme.pdf",
      file_url: "/media/programme.pdf",
    },
    {
      id: "media-3",
      mime_type: "video/mp4",
      original_filename: "highlights.mp4",
      file_url: "/media/highlights.mp4",
    },
  ],
  created_at: "2026-11-28T08:00:00Z",
  updated_at: "2026-12-01T08:00:00Z",
};

vi.mock("@/features/activities/hooks/useActivities", () => ({
  usePublicActivity: mocks.usePublicActivity,
}));

function renderPage(path = "/public/activities/activity-1") {
  return renderEnglish(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/public/activities/:id"
          element={<PublicActivityDetailPage />}
        />
        <Route
          path="/public/activities"
          element={<h1>Activities listing</h1>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

function renderPageWithoutActivityId() {
  return renderEnglish(
    <MemoryRouter initialEntries={["/public/activities"]}>
      <Routes>
        <Route
          path="/public/activities"
          element={<PublicActivityDetailPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("PublicActivityDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.usePublicActivity.mockReturnValue({
      data: activity,
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });
  });

  it("renders the activity details", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { name: "Christmas Celebration" }),
    ).toBeInTheDocument();

    expect(
      screen.getByText("Join our annual Christmas celebration."),
    ).toBeInTheDocument();

    expect(screen.getByText(/Published/i)).toBeInTheDocument();
  });

  it("renders image, document, and video attachments correctly", () => {
    renderPage();

    expect(
      screen.getByRole("img", { name: "celebration.jpg" }),
    ).toHaveAttribute("src", "/media/celebration.jpg");

    expect(screen.getByText("highlights.mp4")).toBeInTheDocument();

    const attachmentLinks = screen.getAllByRole("link", {
      name: "Open attachment",
    });

    expect(attachmentLinks).toHaveLength(2);

    expect(attachmentLinks[0]).toHaveAttribute("href", "/media/programme.pdf");

    expect(attachmentLinks[1]).toHaveAttribute("href", "/media/highlights.mp4");
  });

  it("shows article details without an empty cover for text-only content", () => {
    mocks.usePublicActivity.mockReturnValue({
      data: { ...activity, media: [] },
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });
    renderPage();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Activity details" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Contact the church" }),
    ).toHaveAttribute("href", "/#contact");
    expect(screen.getByText(activity.body)).toBeInTheDocument();
  });

  it("does not show an unpublished record even if returned by a public query", () => {
    mocks.usePublicActivity.mockReturnValue({
      data: { ...activity, status: "DRAFT" },
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });
    renderPage();
    expect(
      screen.queryByRole("heading", { name: activity.title }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(activity.body)).not.toBeInTheDocument();
  });

  it("shows the loading state", () => {
    mocks.usePublicActivity.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: mocks.refetch,
    });

    renderPage();

    expect(screen.getByText("Loading activity")).toBeInTheDocument();
  });

  it("shows an error and allows retrying", async () => {
    const user = userEvent.setup();

    mocks.usePublicActivity.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: mocks.refetch,
    });

    renderPage();

    expect(
      screen.getByRole("heading", { name: "Unable to load activity" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("provides navigation back to the activities listing", () => {
    renderPage();

    expect(
      screen.getAllByRole("link", {
        name: /back to activities|view all activities/i,
      }),
    ).toHaveLength(2);
  });

  it("shows an invalid activity message when the ID is missing", () => {
    renderPageWithoutActivityId();

    expect(
      screen.getByRole("heading", { name: "Invalid activity" }),
    ).toBeInTheDocument();

    expect(mocks.usePublicActivity).toHaveBeenCalledWith("");
  });
});
