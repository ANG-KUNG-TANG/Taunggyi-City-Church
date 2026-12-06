import { describe, expect, it } from "vitest";

import {
  DEFAULT_LANGUAGE,
  isLanguage,
  SUPPORTED_LANGUAGES,
} from "@/i18n/config";

import { en } from "@/i18n/locales/en";
import { my } from "@/i18n/locales/my";

function getTranslationKeys(
  resource: Record<string, unknown>,
  prefix = "",
): string[] {
  return Object.entries(resource).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;

    if (typeof value === "string") {
      return [path];
    }

    if (typeof value === "object" && value !== null) {
      return getTranslationKeys(value as Record<string, unknown>, path);
    }

    return [];
  });
}

describe("Translation resources", () => {
  it("supports English and Burmese", () => {
    expect(SUPPORTED_LANGUAGES).toEqual(["en", "my"]);
  });

  it("uses English as the provisional default", () => {
    expect(DEFAULT_LANGUAGE).toBe("en");
  });

  it("accepts supported language codes", () => {
    expect(isLanguage("en")).toBe(true);
    expect(isLanguage("my")).toBe(true);
  });

  it("rejects unsupported language codes", () => {
    expect(isLanguage("fr")).toBe(false);
    expect(isLanguage("")).toBe(false);
    expect(isLanguage(null)).toBe(false);
    expect(isLanguage(undefined)).toBe(false);
  });

  it("has matching English and Burmese translation keys", () => {
    expect(getTranslationKeys(my).sort()).toEqual(
      getTranslationKeys(en).sort(),
    );
  });

  it("contains Burmese Unicode characters", () => {
    expect(my.common.dashboard).toMatch(/[\u1000-\u109F]/);
  });
});
