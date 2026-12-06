import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearAuthTokens,
  getAuthSessionVersion,
  setAuthTokens,
} from "@/auth/tokenStore";

import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { settingsService } from "@/features/settings/services/settingsService";
import type { UserPreferences } from "@/features/settings/types/settings.types";
import { LANGUAGE_STORAGE_KEY } from "@/i18n/config";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { en } from "@/i18n/locales/en";

vi.mock("@/features/settings/services/settingsService", () => ({
  settingsService: {
    getPreferences: vi.fn(),
    updateLanguage: vi.fn(),
  },
}));

const getPreferences = vi.mocked(settingsService.getPreferences);

const updateLanguage = vi.mocked(settingsService.updateLanguage);

function startSession() {
  setAuthTokens({
    accessToken: "test-access-token",
    expiresIn: 900,
    expiresAt: "2099-01-01T00:00:00Z",
  });

  return getAuthSessionVersion();
}

function preferenceView(accountId: string | null, sessionVersion: number) {
  return (
    <LanguageProvider accountId={accountId} sessionVersion={sessionVersion}>
      <LanguageSelector />
    </LanguageProvider>
  );
}

function selector() {
  return screen.getByRole("combobox");
}

describe("Account language preference", () => {
  beforeEach(() => {
    getPreferences.mockReset();
    updateLanguage.mockReset();
    localStorage.clear();
    clearAuthTokens();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    clearAuthTokens();
    document.documentElement.lang = "en";
  });

  it("loads the signed-in account preference", async () => {
    getPreferences.mockResolvedValue({
      preferred_language: "my",
    });

    const version = startSession();

    render(preferenceView("account-a", version));

    await waitFor(() => {
      expect(selector()).toHaveValue("my");
      expect(selector()).toBeEnabled();
      expect(document.documentElement.lang).toBe("my");
    });

    expect(getPreferences).toHaveBeenCalledWith(
      version,
      expect.any(AbortSignal),
    );
  });

  it("saves an account preference without overwriting the visitor preference", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");

    getPreferences.mockResolvedValue({
      preferred_language: "en",
    });

    updateLanguage.mockResolvedValue({
      preferred_language: "my",
    });

    const version = startSession();

    const { rerender } = render(preferenceView("account-a", version));

    await waitFor(() => {
      expect(selector()).toBeEnabled();
    });

    fireEvent.change(selector(), {
      target: { value: "my" },
    });

    await waitFor(() => {
      expect(selector()).toHaveValue("my");
    });

    expect(updateLanguage).toHaveBeenCalledWith(
      "my",
      version,
      expect.any(AbortSignal),
    );

    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("en");

    clearAuthTokens();

    rerender(preferenceView(null, getAuthSessionVersion()));

    expect(selector()).toHaveValue("en");
  });

  it("allows retry after failing to load the account preference", async () => {
    getPreferences
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce({
        preferred_language: "my",
      });

    render(preferenceView("account-a", startSession()));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      en.settings.loadError,
    );

    expect(selector()).toBeDisabled();

    fireEvent.click(
      screen.getByRole("button", {
        name: en.settings.retry,
      }),
    );

    await waitFor(() => {
      expect(selector()).toHaveValue("my");
      expect(selector()).toBeEnabled();
    });
  });

  it("preserves the confirmed language when saving fails", async () => {
    getPreferences.mockResolvedValue({
      preferred_language: "en",
    });

    updateLanguage.mockRejectedValue(new Error("Network error"));

    render(preferenceView("account-a", startSession()));

    await waitFor(() => {
      expect(selector()).toBeEnabled();
    });

    fireEvent.change(selector(), {
      target: { value: "my" },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      en.settings.saveError,
    );

    expect(selector()).toHaveValue("en");
    expect(selector()).toBeEnabled();
  });

  it("ignores an old save after switching accounts", async () => {
    getPreferences.mockResolvedValue({
      preferred_language: "en",
    });

    let resolveSave!: (preferences: UserPreferences) => void;

    updateLanguage.mockImplementation(
      () =>
        new Promise<UserPreferences>((resolve) => {
          resolveSave = resolve;
        }),
    );

    const { rerender } = render(preferenceView("account-a", startSession()));

    await waitFor(() => {
      expect(selector()).toBeEnabled();
    });

    fireEvent.change(selector(), {
      target: { value: "my" },
    });

    expect(selector()).toBeDisabled();
    expect(updateLanguage).toHaveBeenCalledTimes(1);

    rerender(preferenceView("account-b", startSession()));

    await waitFor(() => {
      expect(selector()).toBeEnabled();
      expect(selector()).toHaveValue("en");
    });

    await act(async () => {
      resolveSave({
        preferred_language: "my",
      });
    });

    expect(selector()).toHaveValue("en");
    expect(document.documentElement.lang).toBe("en");
  });
});
