import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { LANGUAGE_STORAGE_KEY } from "@/i18n/config";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { useLanguage } from "@/i18n/useLanguage";

function TestComponent() {
  const { language, locale, translations: t, setLanguage } = useLanguage();

  return (
    <div>
      <p data-testid="language">{language}</p>
      <p data-testid="locale">{locale}</p>
      <p>{t.common.dashboard}</p>

      <button onClick={() => setLanguage("en")}>English</button>

      <button onClick={() => setLanguage("my")}>Burmese</button>
    </div>
  );
}

function renderProvider() {
  return render(
    <LanguageProvider>
      <TestComponent />
    </LanguageProvider>,
  );
}

describe("LanguageProvider", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = "en";
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    document.documentElement.lang = "en";
  });

  it("initializes with the default language", () => {
    renderProvider();

    expect(screen.getByTestId("language")).toHaveTextContent("en");
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
  });

  it("switches the interface to Burmese", () => {
    renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "Burmese" }));

    expect(screen.getByTestId("language")).toHaveTextContent("my");
    expect(screen.getByText("ဒက်ရှ်ဘုတ်")).toBeInTheDocument();
  });

  it("switches back to English", () => {
    renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "Burmese" }));

    fireEvent.click(screen.getByRole("button", { name: "English" }));

    expect(screen.getByText("Dashboard")).toBeInTheDocument();
  });

  it("persists the selected language", () => {
    renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "Burmese" }));

    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("my");
  });

  it("restores the stored language after remounting", () => {
    const { unmount } = renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "Burmese" }));

    unmount();
    renderProvider();

    expect(screen.getByTestId("language")).toHaveTextContent("my");
  });

  it("falls back when the stored language is invalid", () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "invalid");

    renderProvider();

    expect(screen.getByTestId("language")).toHaveTextContent("en");
  });

  it("updates the HTML language attribute", () => {
    renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "Burmese" }));

    expect(document.documentElement.lang).toBe("my");
  });

  it("provides the selected locale", () => {
    renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "Burmese" }));

    expect(screen.getByTestId("locale")).toHaveTextContent("my-MM");
  });
});
