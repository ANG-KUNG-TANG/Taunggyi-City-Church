import { screen } from "@testing-library/react";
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
