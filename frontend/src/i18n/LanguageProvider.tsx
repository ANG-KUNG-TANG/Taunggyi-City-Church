import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { getAuthSessionVersion } from "@/auth/tokenStore";
import { settingsService } from "@/features/settings/services/settingsService";

import {
  DEFAULT_LANGUAGE,
  LANGUAGE_LOCALES,
  LANGUAGE_STORAGE_KEY,
  isLanguage,
  translations,
} from "./config";

import type { Language } from "./config";
import { LanguageContext } from "./LanguageContext";
import type { LanguagePreferenceStatus } from "./LanguageContext";

interface LanguageProviderProps {
  children: ReactNode;
  accountId?: string | null;
  authLoading?: boolean;
  sessionVersion?: number;
}

interface AccountPreference {
  scope: string;
  language: Language;
  status: LanguagePreferenceStatus;
}

interface PreferenceOperation {
  scope: string;
  controller: AbortController;
  saving: boolean;
}

function getInitialLanguage(): Language {
  try {
    const storedLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);

    if (isLanguage(storedLanguage)) {
      return storedLanguage;
    }
  } catch {
    // Browser storage may be unavailable.
  }

  return DEFAULT_LANGUAGE;
}

export function LanguageProvider({
  children,
  accountId = null,
  authLoading = false,
  sessionVersion = 0,
}: LanguageProviderProps) {
  const [visitorLanguage, setVisitorLanguage] =
    useState<Language>(getInitialLanguage);

  const [accountPreference, setAccountPreference] =
    useState<AccountPreference | null>(null);

  const [retryCount, setRetryCount] = useState(0);

  const operationRef = useRef<PreferenceOperation | null>(null);

  const scope =
    accountId && !authLoading
      ? `${accountId}:${sessionVersion}:${retryCount}`
      : null;

  const currentPreference =
    scope && accountPreference?.scope === scope ? accountPreference : null;

  const language = accountId
    ? (currentPreference?.language ?? DEFAULT_LANGUAGE)
    : visitorLanguage;

  const status: LanguagePreferenceStatus = authLoading
    ? "loading"
    : accountId
      ? (currentPreference?.status ?? "loading")
      : "ready";

  // Store only the anonymous visitor's preference.
  useEffect(() => {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, visitorLanguage);
    } catch {
      // Language switching remains functional
      // when browser storage is unavailable.
    }
  }, [visitorLanguage]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // Load the account preference after authentication.
  useEffect(() => {
    if (!scope) {
      return;
    }

    const controller = new AbortController();

    const operation: PreferenceOperation = {
      scope,
      controller,
      saving: false,
    };

    operationRef.current = operation;

    function isCurrentOperation() {
      return (
        !controller.signal.aborted &&
        operationRef.current === operation &&
        getAuthSessionVersion() === sessionVersion
      );
    }

    void settingsService
      .getPreferences(sessionVersion, controller.signal)
      .then((preferences) => {
        if (!isCurrentOperation()) return;

        setAccountPreference({
          scope,
          language: preferences.preferred_language,
          status: "ready",
        });
      })
      .catch(() => {
        if (!isCurrentOperation()) return;

        setAccountPreference({
          scope,
          language: DEFAULT_LANGUAGE,
          status: "load-error",
        });
      });

    return () => {
      controller.abort();

      if (operationRef.current === operation) {
        operationRef.current = null;
      }
    };
  }, [scope, sessionVersion]);

  function setLanguage(nextLanguage: Language) {
    if (!isLanguage(nextLanguage) || authLoading) {
      return;
    }

    // Anonymous visitors never call the preference API.
    if (!accountId) {
      setVisitorLanguage(nextLanguage);
      return;
    }

    const operation = operationRef.current;

    if (
      !scope ||
      !operation ||
      operation.scope !== scope ||
      operation.controller.signal.aborted ||
      operation.saving ||
      !currentPreference ||
      (currentPreference.status !== "ready" &&
        currentPreference.status !== "save-error") ||
      getAuthSessionVersion() !== sessionVersion
    ) {
      return;
    }

    if (nextLanguage === currentPreference.language) {
      return;
    }

    operation.saving = true;

    setAccountPreference({
      ...currentPreference,
      status: "saving",
    });

    function isCurrentOperation() {
      return (
        !operation?.controller.signal.aborted &&
        operationRef.current === operation &&
        getAuthSessionVersion() === sessionVersion
      );
    }

    void settingsService
      .updateLanguage(nextLanguage, sessionVersion, operation.controller.signal)
      .then((preferences) => {
        if (!isCurrentOperation()) return;

        setAccountPreference({
          scope,
          language: preferences.preferred_language,
          status: "ready",
        });
      })
      .catch(() => {
        if (!isCurrentOperation()) return;

        setAccountPreference({
          ...currentPreference,
          status: "save-error",
        });
      })
      .finally(() => {
        operation.saving = false;
      });
  }

  function retryAccountPreference() {
    if (scope && currentPreference?.status === "load-error") {
      setRetryCount((previous) => previous + 1);
    }
  }

  return (
    <LanguageContext.Provider
      value={{
        language,
        locale: LANGUAGE_LOCALES[language],
        translations: translations[language],
        status,
        setLanguage,
        retryAccountPreference,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}
