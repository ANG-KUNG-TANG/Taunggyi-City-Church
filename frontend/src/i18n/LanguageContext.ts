import { createContext } from "react";

import type { Language, Translations } from "./config";

export type LanguagePreferenceStatus =
  "ready" | "loading" | "saving" | "load-error" | "save-error";

export interface LanguageContextValue {
  language: Language;
  locale: string;
  translations: Translations;
  status: LanguagePreferenceStatus;
  setLanguage: (language: Language) => void;
  retryAccountPreference: () => void;
}

export const LanguageContext = createContext<LanguageContextValue | undefined>(
  undefined,
);
