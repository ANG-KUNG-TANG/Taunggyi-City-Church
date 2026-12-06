import { en } from "./locales/en";
import { my } from "./locales/my";

export const SUPPORTED_LANGUAGES = ["en", "my"] as const;

export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = "en";

export const LANGUAGE_STORAGE_KEY = "tcc.language";

type TranslationShape<T> = {
  [K in keyof T]: T[K] extends string ? string : TranslationShape<T[K]>;
};

export type Translations = TranslationShape<typeof en>;

export const translations = {
  en,
  my,
} satisfies Record<Language, Translations>;

export const LANGUAGE_OPTIONS = [
  {
    value: "en",
    label: "English",
  },
  {
    value: "my",
    label: "မြန်မာ",
  },
] as const;

export const LANGUAGE_LOCALES: Record<Language, string> = {
  en: "en",
  my: "my-MM",
};

export function isLanguage(value: unknown): value is Language {
  return SUPPORTED_LANGUAGES.some((language) => language === value);
}
