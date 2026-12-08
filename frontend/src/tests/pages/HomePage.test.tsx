import { screen } from "@testing-library/react";
import { renderEnglish } from "@/tests/support/renderEnglish";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HomePage } from "@/pages/HomePage";

const mocks = vi.hoisted(() => ({
  usePublicChurchInformation: vi.fn(),
}));

vi.mock("@/features/churchInfo/hooks/useChurchInfo", () => ({
  usePublicChurchInformation: mocks.usePublicChurchInformation,
}));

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
});
