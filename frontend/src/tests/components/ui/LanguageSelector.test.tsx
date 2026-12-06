import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY } from "@/i18n/config";

function renderSelector() {
  return render(
    <LanguageProvider>
      <LanguageSelector />
    </LanguageProvider>,
  );
}

describe("LanguageSelector", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    document.documentElement.lang = "en";
  });

  it("renders both supported languages", () => {
    renderSelector();

    expect(screen.getByRole("option", { name: "English" })).toBeInTheDocument();

    expect(screen.getByRole("option", { name: "မြန်မာ" })).toBeInTheDocument();
  });

  it("changes the selected language", () => {
    renderSelector();

    const selector = screen.getByRole("combobox");

    fireEvent.change(selector, {
      target: { value: "my" },
    });

    expect(selector).toHaveValue("my");
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("my");
  });

  it("translates its accessible label", () => {
    renderSelector();

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "my" },
    });

    expect(
      screen.getByRole("combobox", {
        name: "ဘာသာစကား",
      }),
    ).toBeInTheDocument();
  });
});
