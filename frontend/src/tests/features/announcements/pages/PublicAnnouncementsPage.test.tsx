import { screen } from "@testing-library/react";
import { renderEnglish } from "@/tests/support/renderEnglish";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PublicAnnouncementsPage } from "@/features/announcements/pages/PublicAnnouncementsPage";

const mocks = vi.hoisted(() => ({
  usePublicAnnouncements: vi.fn(),
  refetch: vi.fn(),
}));

const announcements = [
  {
    id: "announcement-1",
    title: "Christmas Service Schedule",
    body: "Join us for our Christmas services.",
    status: "PUBLISHED",
    published_by: "pastor-1",
    published_at: "2026-12-01T08:00:00Z",
    media: [
      {
        id: "media-1",
        mime_type: "application/pdf",
        original_filename: "schedule.pdf",
        file_url: "/media/schedule.pdf",
      },
      {
        id: "media-2",
        mime_type: "image/jpeg",
        original_filename: "christmas.jpg",
        file_url: "/media/christmas.jpg",
      },
    ],
    created_at: "2026-11-28T08:00:00Z",
    updated_at: "2026-12-01T08:00:00Z",
  },
  {
    id: "announcement-2",
    title: "Sunday Worship Update",
    body: "Please take note of the updated Sunday worship arrangements.",
    status: "PUBLISHED",
    published_by: "pastor-1",
    published_at: "2026-11-29T08:00:00Z",
    media: [],
    created_at: "2026-11-28T08:00:00Z",
    updated_at: "2026-11-29T08:00:00Z",
  },
];

vi.mock("@/features/announcements/hooks/useAnnouncements", () => ({
  usePublicAnnouncements: mocks.usePublicAnnouncements,
}));

function renderPage() {
  return renderEnglish(
    <MemoryRouter>
      <PublicAnnouncementsPage />
    </MemoryRouter>,
  );
}

describe("PublicAnnouncementsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.usePublicAnnouncements.mockReturnValue({
      data: {
        count: 2,
        next: null,
        previous: null,
        results: announcements,
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: mocks.refetch,
    });
  });

  it("renders published announcements", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { name: "Church Announcements" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Christmas Service Schedule" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Sunday Worship Update" }),
    ).toBeInTheDocument();

    expect(screen.getByText("2 published announcements")).toBeInTheDocument();
  });

  it("links each announcement to its detail page", () => {
    renderPage();

    const links = screen.getAllByRole("link", {
      name: "Read more",
    });

    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute(
      "href",
      "/public/announcements/announcement-1",
    );
    expect(links[1]).toHaveAttribute(
      "href",
      "/public/announcements/announcement-2",
    );
  });

  it("uses the first image attachment rather than a preceding PDF", () => {
    renderPage();

    expect(screen.getByRole("img", { name: "christmas.jpg" })).toHaveAttribute(
      "src",
      "/media/christmas.jpg",
    );
  });

  it("filters published content and changes the view", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "List" }));
    expect(screen.getByRole("button", { name: "List" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const field = screen.getByRole("searchbox", {
      name: "Search announcements",
    });
    await user.type(field, "no-match-987");
    expect(
      screen.queryByRole("heading", { name: "Christmas Service Schedule" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("No matching results.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(
      screen.getByRole("heading", { name: "Christmas Service Schedule" }),
    ).toBeInTheDocument();
  });

  it("shows the loading state", () => {
    mocks.usePublicAnnouncements.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      isFetching: true,
      refetch: mocks.refetch,
    });

    renderPage();

    expect(screen.getByText("Loading announcements")).toBeInTheDocument();
  });

  it("shows an error and allows retrying", async () => {
    const user = userEvent.setup();

    mocks.usePublicAnnouncements.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      isFetching: false,
      error: new Error("Network error"),
      refetch: mocks.refetch,
    });

    renderPage();

    expect(screen.getByRole("alert")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("shows the empty state when no announcements exist", () => {
    mocks.usePublicAnnouncements.mockReturnValue({
      data: {
        count: 0,
        next: null,
        previous: null,
        results: [],
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: mocks.refetch,
    });

    renderPage();

    expect(
      screen.getByRole("heading", {
        name: "No announcements published yet",
      }),
    ).toBeInTheDocument();
  });

  it("loads the previous page when Previous is clicked", async () => {
    const user = userEvent.setup();

    mocks.usePublicAnnouncements.mockImplementation((page: number) => ({
      data: {
        count: 40,
        next:
          page === 1
            ? "http://localhost/api/v1/public/announcements/?page=2"
            : null,
        previous:
          page > 1
            ? "http://localhost/api/v1/public/announcements/?page=1"
            : null,
        results: announcements,
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: mocks.refetch,
    }));

    renderPage();

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(mocks.usePublicAnnouncements).toHaveBeenLastCalledWith(2);

    await user.click(screen.getByRole("button", { name: "Previous" }));

    expect(mocks.usePublicAnnouncements).toHaveBeenLastCalledWith(1);
  });

  it("disables pagination buttons when no additional pages exist", () => {
    renderPage();

    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();

    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });
});
