import { fireEvent, screen, within } from "@testing-library/react";
import { renderEnglish } from "@/tests/support/renderEnglish";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PublicActivitiesPage } from "@/features/activities/pages/PublicActivitiesPage";

const mocks = vi.hoisted(() => ({
  usePublicActivities: vi.fn(),
  refetch: vi.fn(),
}));

const activities = [
  {
    id: "activity-1",
    title: "Sunday Worship Service",
    body: "Join us for our weekly worship service.",
    status: "PUBLISHED",
    published_by: "pastor-1",
    published_at: "2026-12-01T08:00:00Z",
    media: [
      {
        id: "media-1",
        mime_type: "application/pdf",
        original_filename: "programme.pdf",
        file_url: "/media/programme.pdf",
      },
      {
        id: "media-2",
        mime_type: "image/jpeg",
        original_filename: "worship.jpg",
        file_url: "/media/worship.jpg",
      },
    ],
    created_at: "2026-11-28T08:00:00Z",
    updated_at: "2026-12-01T08:00:00Z",
  },
];

vi.mock("@/features/activities/hooks/useActivities", () => ({
  usePublicActivities: mocks.usePublicActivities,
}));

function renderPage() {
  return renderEnglish(
    <MemoryRouter>
      <PublicActivitiesPage />
    </MemoryRouter>,
  );
}

describe("PublicActivitiesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.usePublicActivities.mockReturnValue({
      data: activities,
      isLoading: false,
      isError: false,
      error: null,
      refetch: mocks.refetch,
    });
  });

  it("renders published activities", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { name: "Church Activities" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Published Activities" }),
    ).toBeInTheDocument();

    expect(screen.getByText("Sunday Worship Service")).toBeInTheDocument();
    expect(
      screen.getByText("Join us for our weekly worship service."),
    ).toBeInTheDocument();
  });

  it("links to the activity detail page", () => {
    renderPage();

    expect(screen.getByRole("link", { name: "Read more" })).toHaveAttribute(
      "href",
      "/public/activities/activity-1",
    );
  });

  it("uses the first image attachment rather than a preceding PDF", () => {
    renderPage();

    const image = screen.getByRole("img", { name: "worship.jpg" });

    expect(image).toHaveAttribute("src", "/media/worship.jpg");
  });

  it("renders text-only cards when no usable image URL exists", () => {
    mocks.usePublicActivities.mockReturnValue({
      data: [
        {
          ...activities[0],
          media: [{ ...activities[0].media[1], file_url: undefined }],
        },
      ],
      isLoading: false,
      isError: false,
    });
    renderPage();
    const card = screen.getByRole("article");
    expect(within(card).queryByRole("img")).not.toBeInTheDocument();
    expect(
      within(card).getByRole("heading", { name: activities[0].title }),
    ).toBeInTheDocument();
    expect(
      within(card).getByRole("link", { name: "Read more" }),
    ).toBeInTheDocument();
  });

  it("removes a failed thumbnail while retaining the published article link", () => {
    renderPage();
    fireEvent.error(screen.getByRole("img", { name: "worship.jpg" }));
    expect(
      screen.queryByRole("img", { name: "worship.jpg" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Read more" })).toHaveAttribute(
      "href",
      "/public/activities/activity-1",
    );
  });

  it("filters published content and changes the view", async () => {
    const { userEvent } = await import("@testing-library/user-event");
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "List" }));
    expect(screen.getByRole("button", { name: "List" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const field = screen.getByRole("searchbox", { name: "Search activities" });
    await user.type(field, "no-match-987");
    expect(
      screen.queryByRole("heading", { name: "Sunday Worship Service" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("No matching results.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(
      screen.getByRole("heading", { name: "Sunday Worship Service" }),
    ).toBeInTheDocument();
  });

  it("shows the loading state", () => {
    mocks.usePublicActivities.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
      refetch: mocks.refetch,
    });

    renderPage();

    expect(screen.getByText("Loading activities")).toBeInTheDocument();
  });

  it("shows an error and allows retrying", async () => {
    const { userEvent } = await import("@testing-library/user-event");
    const user = userEvent.setup();

    mocks.usePublicActivities.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error("Network unavailable"),
      refetch: mocks.refetch,
    });

    renderPage();

    expect(screen.getByRole("alert")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /try again/i }));

    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("shows an empty state when no activities are published", () => {
    mocks.usePublicActivities.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: mocks.refetch,
    });

    renderPage();

    expect(screen.getByText("No activities published yet")).toBeInTheDocument();
  });
});
