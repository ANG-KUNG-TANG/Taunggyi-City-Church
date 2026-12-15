import { screen } from "@testing-library/react";
import { renderEnglish } from "@/tests/support/renderEnglish";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PublicAnnouncementDetailPage } from "@/features/announcements/pages/PublicAnnouncementDetailPage";

const mocks = vi.hoisted(() => ({
  usePublicAnnouncement: vi.fn(),
  refetch: vi.fn(),
}));

const announcement = {
  id: "announcement-1",
  title: "Christmas Service Schedule",
  body: "Please join us for our Christmas services.",
  status: "PUBLISHED",
  published_by: "pastor-1",
  published_at: "2026-12-01T08:00:00Z",
  media: [
    {
      id: "media-1",
      mime_type: "image/jpeg",
      original_filename: "christmas-service.jpg",
      file_url: "/media/christmas-service.jpg",
    },
    {
      id: "media-2",
      mime_type: "application/pdf",
      original_filename: "service-schedule.pdf",
      file_url: "/media/service-schedule.pdf",
    },
    {
      id: "media-3",
      mime_type: "video/mp4",
      original_filename: "service-message.mp4",
      file_url: "/media/service-message.mp4",
    },
  ],
  created_at: "2026-11-28T08:00:00Z",
  updated_at: "2026-12-01T08:00:00Z",
};

vi.mock("@/features/announcements/hooks/useAnnouncements", () => ({
  usePublicAnnouncement: mocks.usePublicAnnouncement,
}));

function renderPage(path = "/public/announcements/announcement-1") {
  return renderEnglish(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/public/announcements/:id"
          element={<PublicAnnouncementDetailPage />}
        />
        <Route
          path="/public/announcements"
          element={<h1>Announcements listing</h1>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

function renderPageWithoutAnnouncementId() {
  return renderEnglish(
    <MemoryRouter initialEntries={["/public/announcements"]}>
      <Routes>
        <Route
          path="/public/announcements"
          element={<PublicAnnouncementDetailPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("PublicAnnouncementDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.usePublicAnnouncement.mockReturnValue({
      data: announcement,
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });
  });

  it("renders the announcement details", () => {
    renderPage();

    expect(
      screen.getByRole("heading", {
        name: "Christmas Service Schedule",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByText("Please join us for our Christmas services."),
    ).toBeInTheDocument();

    expect(screen.getByText(/Published/i)).toBeInTheDocument();
  });

  it("renders image, document, and video attachments correctly", () => {
    renderPage();

    expect(
      screen.getByRole("img", {
        name: "christmas-service.jpg",
      }),
    ).toHaveAttribute("src", "/media/christmas-service.jpg");

    expect(screen.getByText("service-message.mp4")).toBeInTheDocument();

    const attachmentLinks = screen.getAllByRole("link", {
      name: "Open attachment",
    });

    expect(attachmentLinks).toHaveLength(2);

    expect(attachmentLinks[0]).toHaveAttribute(
      "href",
      "/media/service-schedule.pdf",
    );

    expect(attachmentLinks[1]).toHaveAttribute(
      "href",
      "/media/service-message.mp4",
    );
  });

  it("shows article details without an empty cover for text-only content", () => {
    mocks.usePublicAnnouncement.mockReturnValue({
      data: { ...announcement, media: [] },
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });
    renderPage();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Announcement details" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Contact the church" }),
    ).toHaveAttribute("href", "/#contact");
    expect(screen.getByText(announcement.body)).toBeInTheDocument();
  });

  it("does not show an unpublished record even if returned by a public query", () => {
    mocks.usePublicAnnouncement.mockReturnValue({
      data: { ...announcement, status: "DRAFT" },
      isLoading: false,
      isError: false,
      refetch: mocks.refetch,
    });
    renderPage();
    expect(
      screen.queryByRole("heading", { name: announcement.title }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(announcement.body)).not.toBeInTheDocument();
  });

  it("shows the loading state", () => {
    mocks.usePublicAnnouncement.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: mocks.refetch,
    });

    renderPage();

    expect(screen.getByText("Loading announcement")).toBeInTheDocument();
  });

  it("shows an error and allows retrying", async () => {
    const user = userEvent.setup();

    mocks.usePublicAnnouncement.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: mocks.refetch,
    });

    renderPage();

    expect(
      screen.getByRole("heading", {
        name: "Unable to load announcement",
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("provides navigation back to the announcements listing", () => {
    renderPage();

    expect(
      screen.getAllByRole("link", {
        name: /back to announcements|view all announcements/i,
      }),
    ).toHaveLength(2);
  });

  it("shows an invalid announcement message when the ID is missing", () => {
    renderPageWithoutAnnouncementId();

    expect(
      screen.getByRole("heading", {
        name: "Invalid announcement",
      }),
    ).toBeInTheDocument();

    expect(mocks.usePublicAnnouncement).toHaveBeenCalledWith("");
  });
});
