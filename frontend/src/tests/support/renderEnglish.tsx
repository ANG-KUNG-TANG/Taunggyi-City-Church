import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";

import { LanguageContext } from "@/i18n/LanguageContext";
import { LANGUAGE_LOCALES, translations } from "@/i18n/config";

function EnglishLanguage({ children }: { children: ReactNode }) {
  return (
    <LanguageContext.Provider
      value={{
        language: "en",
        locale: LANGUAGE_LOCALES.en,
        translations: translations.en,
        status: "ready",
        setLanguage: () => undefined,
        retryAccountPreference: () => undefined,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function renderEnglish(
  ui: ReactElement,
  options?: Omit<RenderOptions, "wrapper">,
) {
  return render(ui, { ...options, wrapper: EnglishLanguage });
}
