import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockUsePublicChurchInformation } = vi.hoisted(() => ({
  mockUsePublicChurchInformation: vi.fn(),
}));

vi.mock("@/features/churchInfo/hooks/useChurchInfo", () => ({
  usePublicChurchInformation: mockUsePublicChurchInformation,
}));

import { PublicLayout } from "@/layouts/PublicLayout";

describe("PublicLayout", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockUsePublicChurchInformation.mockReturnValue({
      data: {
        church_name: "Taunggyi City Church",
        description: "A church community built on faith and fellowship.",
        address: "Taunggyi, Myanmar",
        phone: "+959123456789",
        email: "info@example.com",
        website: "https://example.com",
        social_links: [
          {
            platform: "Facebook",
            url: "https://facebook.com/example",
          },
        ],
      },
    });
  });

  function renderLayout() {
    return render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<div>Page content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
  }

  it("renders the church name in the header and footer", () => {
    renderLayout();

    expect(screen.getAllByText("TAUNGGYI CITY CHURCH")).toHaveLength(1);
    expect(
      screen.getByText("Taunggyi City Church", { selector: "span" }),
    ).toBeInTheDocument();
  });

  it("renders the nested page content", () => {
    renderLayout();

    expect(screen.getByText("Page content")).toBeInTheDocument();
  });

  it("renders church contact information in the footer", () => {
    renderLayout();

    expect(screen.getByText("Taunggyi, Myanmar")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "info@example.com" }),
    ).toHaveAttribute("href", "mailto:info@example.com");
    expect(screen.getByRole("link", { name: "+959123456789" })).toHaveAttribute(
      "href",
      "tel:+959123456789",
    );
  });

  it("renders safe website and social links", () => {
    renderLayout();

    expect(
      screen.getByRole("link", { name: "Visit our website" }),
    ).toHaveAttribute("href", "https://example.com/");
    expect(screen.getByRole("link", { name: "Facebook" })).toHaveAttribute(
      "href",
      "https://facebook.com/example",
    );
  });

  it("renders the public navigation links", () => {
    renderLayout();

    const navigation = screen.getByRole("navigation", {
      name: "Main navigation",
    });

    expect(navigation).toHaveTextContent("Home");
    expect(navigation).toHaveTextContent("About Us");
    expect(navigation).toHaveTextContent("Activities");
    expect(navigation).toHaveTextContent("Announcements");
    expect(navigation).not.toHaveTextContent("Ministries");
  });

  it("opens and closes the mobile navigation", async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(screen.getByRole("button", { name: "Open menu" }));

    expect(
      screen.getByRole("navigation", { name: "Mobile navigation" }),
    ).toBeInTheDocument();

    const mobileNavigation = screen.getByRole("navigation", {
      name: "Mobile navigation",
    });

    await user.click(
      within(mobileNavigation).getByRole("link", { name: "Activities" }),
    );
    expect(
      screen.queryByRole("navigation", { name: "Mobile navigation" }),
    ).not.toBeInTheDocument();
  });

  it("uses fallback church information when data is unavailable", () => {
    mockUsePublicChurchInformation.mockReturnValue({
      data: undefined,
    });

    renderLayout();

    expect(screen.getByText("TAUNGGYI CITY CHURCH")).toBeInTheDocument();

    expect(
      screen.getByText(
        "A community brought together through faith, fellowship, and service.",
      ),
    ).toBeInTheDocument();
  });
});
