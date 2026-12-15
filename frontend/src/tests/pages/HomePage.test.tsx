import { fireEvent, screen, within } from "@testing-library/react";
import { renderEnglish } from "@/tests/support/renderEnglish";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HomePage } from "@/pages/HomePage";

const mocks = vi.hoisted(() => ({
  usePublicChurchInformation: vi.fn(),
  usePublicActivities: vi.fn(),
  usePublicAnnouncements: vi.fn(),
}));

vi.mock("@/features/churchInfo/hooks/useChurchInfo", () => ({
  usePublicChurchInformation: mocks.usePublicChurchInformation,
}));

vi.mock("@/features/activities/hooks/useActivities", () => ({
  usePublicActivities: mocks.usePublicActivities,
}));
vi.mock("@/features/announcements/hooks/useAnnouncements", () => ({
  usePublicAnnouncements: mocks.usePublicAnnouncements,
}));

const published = {
  id: "published-1",
  title: "Published camp",
  body: "Camp information",
  status: "PUBLISHED",
  published_at: "2026-12-12T00:00:00Z",
};
const draft = {
  ...published,
  id: "draft-1",
  title: "Private draft",
  status: "DRAFT",
};
const archived = {
  ...published,
  id: "archived-1",
  title: "Archived content",
  status: "ARCHIVED",
};
const churchInformation = {
  church_name: "Taunggyi City Church",
  description: "A community growing together in faith.",
  address: "Taunggyi, Myanmar",
  phone: "+959123456789",
  email: "contact@example.com",
  website: "https://example.com",
  service_times: [
    { day: "Sunday", time: "09:00" },
    { day: "Wednesday", time: "18:00" },
  ],
  social_links: [{ platform: "Facebook", url: "https://facebook.com/example" }],
  updated_at: "2026-12-01T08:00:00Z",
};

function renderPage() {
  return renderEnglish(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );
}

describe("HomePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.usePublicActivities.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    mocks.usePublicAnnouncements.mockReturnValue({
      data: { results: [] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    mocks.usePublicChurchInformation.mockReturnValue({
      data: churchInformation,
      isError: false,
    });
  });

  it("renders published church information", () => {
    renderPage();

    expect(
      screen.getByText("Welcome to Taunggyi City Church"),
    ).toBeInTheDocument();

    expect(
      screen.getAllByText("A community growing together in faith."),
    ).toHaveLength(2);
  });

  it("renders available service times", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { name: "Service Times" }),
    ).toBeInTheDocument();

    expect(screen.getByText("Sunday")).toBeInTheDocument();
    expect(screen.getByText("09:00")).toBeInTheDocument();
    expect(screen.getByText("Wednesday")).toBeInTheDocument();
    expect(screen.getByText("18:00")).toBeInTheDocument();
  });

  it("renders contact information and safe external links", () => {
    renderPage();

    expect(screen.getByText("Taunggyi, Myanmar")).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "+959123456789" })).toHaveAttribute(
      "href",
      "tel:+959123456789",
    );

    expect(
      screen.getByRole("link", { name: "contact@example.com" }),
    ).toHaveAttribute("href", "mailto:contact@example.com");

    expect(
      screen.getByRole("link", { name: "https://example.com/" }),
    ).toHaveAttribute("href", "https://example.com/");

    const facebookLink = screen.getByRole("link", { name: "Facebook" });

    expect(facebookLink).toHaveAttribute(
      "href",
      "https://facebook.com/example",
    );
    expect(facebookLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(facebookLink).toHaveAttribute("target", "_blank");
  });

  it("shows a temporary error message when church information cannot be loaded", () => {
    mocks.usePublicChurchInformation.mockReturnValue({
      data: undefined,
      isError: true,
    });

    renderPage();

    expect(
      screen.getByText("Some church information is temporarily unavailable."),
    ).toBeInTheDocument();

    expect(
      screen.getByText("Welcome to Taunggyi City Church"),
    ).toBeInTheDocument();
  });

  it("uses fallback content when church information is unavailable", () => {
    mocks.usePublicChurchInformation.mockReturnValue({
      data: undefined,
      isError: false,
    });

    renderPage();

    expect(
      screen.getByText("Welcome to Taunggyi City Church"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Service Times" }),
    ).not.toBeInTheDocument();
  });

  it("rejects unsafe website and social URLs", () => {
    mocks.usePublicChurchInformation.mockReturnValue({
      data: {
        ...churchInformation,
        website: "javascript:alert(1)",
        social_links: [{ platform: "Unsafe", url: "javascript:alert(1)" }],
      },
      isError: false,
    });

    renderPage();

    expect(
      screen.queryByRole("link", { name: "Unsafe" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "javascript:alert(1)" }),
    ).not.toBeInTheDocument();
  });

  it("links to public activities and announcements", () => {
    renderPage();

    expect(
      screen.getByRole("link", { name: "View Activities" }),
    ).toHaveAttribute("href", "/public/activities");

    expect(
      screen.getByRole("link", { name: "View Announcements" }),
    ).toHaveAttribute("href", "/public/announcements");
  });
  it("renders the approved city church identity and three locations", () => {
    renderPage();
    expect(
      screen.getByRole("heading", { name: "Faith. Hope. Community." }),
    ).toBeInTheDocument();
    for (const name of ["Taunggyi", "Pinpet", "Ban Yin"]) {
      expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    }
  });

  it("shows only published activity and announcement previews", () => {
    mocks.usePublicActivities.mockReturnValue({
      data: [published, draft, archived],
      isLoading: false,
      isError: false,
    });
    const announcement = {
      ...published,
      id: "announcement-1",
      title: "Published announcement",
    };
    mocks.usePublicAnnouncements.mockReturnValue({
      data: { results: [announcement, draft, archived] },
      isLoading: false,
      isError: false,
    });
    renderPage();
    expect(
      screen.getByRole("link", { name: "Read more: Published camp" }),
    ).toHaveAttribute("href", "/public/activities/published-1");
    expect(
      screen.getByRole("link", { name: "Read more: Published announcement" }),
    ).toHaveAttribute("href", "/public/announcements/announcement-1");
    expect(screen.queryByText("Private draft")).not.toBeInTheDocument();
    expect(screen.queryByText("Archived content")).not.toBeInTheDocument();
  });

  it("shows a featured activity image and a text-only secondary activity", () => {
    mocks.usePublicActivities.mockReturnValue({
      data: [
        {
          ...published,
          media: [
            {
              id: "document",
              mime_type: "application/pdf",
              file_url: "/media/programme.pdf",
            },
            {
              id: "photo",
              mime_type: "image/jpeg",
              original_filename: "camp.jpg",
              file_url: "/media/camp.jpg",
            },
          ],
        },
        { ...published, id: "second", title: "Second activity", media: [] },
        { ...published, id: "third", title: "Third activity", media: [] },
      ],
      isLoading: false,
      isError: false,
    });
    renderPage();
    const featured = screen
      .getByRole("heading", { name: "Published camp" })
      .closest("article")!;
    const secondary = screen
      .getByRole("heading", { name: "Second activity" })
      .closest("article")!;
    expect(featured).toHaveClass("home-preview-featured");
    const image = within(featured).getByRole("img", { name: "camp.jpg" });
    expect(image).toHaveAttribute("src", "/media/camp.jpg");
    expect(within(secondary).queryByRole("img")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Third activity" }),
    ).not.toBeInTheDocument();
    fireEvent.error(image);
    expect(within(featured).queryByRole("img")).not.toBeInTheDocument();
    expect(
      within(featured).getByRole("link", { name: "Read more: Published camp" }),
    ).toHaveAttribute("href", "/public/activities/published-1");
  });

  it("displays up to three published announcements in text-only preview cards", () => {
    mocks.usePublicAnnouncements.mockReturnValue({
      data: {
        results: [1, 2, 3, 4].map((number) => ({
          ...published,
          id: `notice-${number}`,
          title: `Notice ${number}`,
        })),
      },
      isLoading: false,
      isError: false,
    });
    renderPage();
    for (const number of [1, 2, 3]) {
      const heading = screen.getByRole("heading", { name: `Notice ${number}` });
      const article = heading.closest("article")!;
      expect(within(article).queryByRole("img")).not.toBeInTheDocument();
      expect(
        within(article).getByRole("link", {
          name: `Read more: Notice ${number}`,
        }),
      ).toHaveAttribute("href", `/public/announcements/notice-${number}`);
    }
    expect(
      screen.queryByRole("heading", { name: "Notice 4" }),
    ).not.toBeInTheDocument();
  });

  it("does not display stale activity data after a public query error", () => {
    mocks.usePublicActivities.mockReturnValue({
      data: [published],
      isError: true,
      isLoading: false,
      refetch: vi.fn(),
    });
    renderPage();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unable to load published activities.",
    );
    expect(screen.queryByText("Published camp")).not.toBeInTheDocument();
  });

  it("does not display stale announcement data after a public query error", () => {
    mocks.usePublicAnnouncements.mockReturnValue({
      data: { results: [published] },
      isError: true,
      isLoading: false,
      refetch: vi.fn(),
    });
    renderPage();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unable to load published announcements.",
    );
    expect(screen.queryByText("Published camp")).not.toBeInTheDocument();
  });
});
