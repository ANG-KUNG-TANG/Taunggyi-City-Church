import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LANGUAGE_STORAGE_KEY } from "@/i18n/config";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { my } from "@/i18n/locales/my";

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
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);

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

  afterEach(() => {
    cleanup();
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    document.documentElement.lang = "en";
  });

  function renderLayout() {
    return render(
      <LanguageProvider>
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<div>Page content</div>} />

              <Route
                path="/public/activities"
                element={<div>Activities page content</div>}
              />
            </Route>
          </Routes>
        </MemoryRouter>
      </LanguageProvider>,
    );
  }

  it("renders the church name in the header and footer", () => {
    renderLayout();

    expect(screen.getAllByText("TAUNGGYI CITY CHURCH")).toHaveLength(1);

    expect(
      screen.getByText("Taunggyi City Church", {
        selector: "span",
      }),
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
      screen.getByRole("link", {
        name: "info@example.com",
      }),
    ).toHaveAttribute("href", "mailto:info@example.com");

    expect(
      screen.getByRole("link", {
        name: "+959123456789",
      }),
    ).toHaveAttribute("href", "tel:+959123456789");
  });

  it("renders safe website and social links", () => {
    renderLayout();

    expect(
      screen.getByRole("link", {
        name: "Visit our website",
      }),
    ).toHaveAttribute("href", "https://example.com/");

    expect(
      screen.getByRole("link", {
        name: "Facebook",
      }),
    ).toHaveAttribute("href", "https://facebook.com/example");
  });

  it("renders the public navigation links", () => {
    renderLayout();

    const navigation = screen.getByRole("navigation", {
      name: "Main navigation",
    });

    expect(navigation).toHaveTextContent("Locations");
    expect(navigation).toHaveTextContent("About Us");
    expect(navigation).toHaveTextContent("Activities");
    expect(navigation).toHaveTextContent("Announcements");
    expect(navigation).toHaveTextContent("Children & youth");
    expect(
      within(navigation).getByRole("link", { name: "Activities" }),
    ).toHaveAttribute("href", "/#events");
  });

  it("opens and closes the mobile navigation", async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(
      screen.getByRole("button", {
        name: "Open menu",
      }),
    );

    const mobileNavigation = screen.getByRole("navigation", {
      name: "Mobile navigation",
    });

    expect(mobileNavigation).toBeInTheDocument();

    await user.click(
      within(mobileNavigation).getByRole("link", {
        name: "Activities",
      }),
    );

    expect(
      screen.queryByRole("navigation", {
        name: "Mobile navigation",
      }),
    ).not.toBeInTheDocument();

    expect(screen.getByText("Page content")).toBeInTheDocument();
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

  it("translates public navigation and footer to Burmese", async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.selectOptions(screen.getByRole("combobox"), "my");

    const navigation = screen.getByRole("navigation", {
      name: my.public.mainNavigation,
    });

    expect(navigation).toHaveTextContent("ဝတ်ပြုရာနေရာများ");
    expect(navigation).toHaveTextContent(my.public.aboutUs);
    expect(navigation).toHaveTextContent(my.common.activities);
    expect(navigation).toHaveTextContent(my.common.announcements);

    expect(screen.getByText(my.public.connectWithUs)).toBeInTheDocument();

    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("my");

    expect(document.documentElement.lang).toBe("my");
  });

  it("preserves backend church information when language changes", async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.selectOptions(screen.getByRole("combobox"), "my");

    expect(screen.getByText("TAUNGGYI CITY CHURCH")).toBeInTheDocument();

    expect(
      screen.getByText("A church community built on faith and fellowship."),
    ).toBeInTheDocument();

    expect(screen.getByText("Taunggyi, Myanmar")).toBeInTheDocument();

    expect(
      screen.getByRole("link", {
        name: "info@example.com",
      }),
    ).toHaveAttribute("href", "mailto:info@example.com");

    expect(
      screen.getByRole("link", {
        name: my.public.visitWebsite,
      }),
    ).toHaveAttribute("href", "https://example.com/");
  });

  it("preserves the selected language during mobile navigation", async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(
      screen.getByRole("button", {
        name: "Open menu",
      }),
    );

    await user.selectOptions(screen.getByRole("combobox"), "my");

    const navigation = screen.getByRole("navigation", {
      name: my.public.mobileNavigation,
    });

    await user.click(
      within(navigation).getByRole("link", {
        name: my.common.activities,
      }),
    );

    expect(screen.getByText("Page content")).toBeInTheDocument();

    expect(screen.getByRole("combobox")).toHaveValue("my");

    await user.selectOptions(screen.getByRole("combobox"), "en");

    expect(screen.getByText("Page content")).toBeInTheDocument();

    expect(document.documentElement.lang).toBe("en");
  });

  it("translates fallback church information to Burmese", async () => {
    mockUsePublicChurchInformation.mockReturnValue({
      data: undefined,
    });

    const user = userEvent.setup();
    renderLayout();

    await user.selectOptions(screen.getByRole("combobox"), "my");

    expect(screen.getAllByText(my.common.appName)).toHaveLength(2);

    expect(screen.getByText(my.public.defaultDescription)).toBeInTheDocument();
  });
});
