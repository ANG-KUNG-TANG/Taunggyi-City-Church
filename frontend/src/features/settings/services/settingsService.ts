import type { AxiosRequestConfig } from "axios";

import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { isLanguage } from "@/i18n/config";
import type { Language } from "@/i18n/config";
import type { UserPreferences } from "@/features/settings/types/settings.types";

type SessionBoundConfig = AxiosRequestConfig & {
  expectedAuthSessionVersion: number;
};

function requestConfig(
  sessionVersion: number,
  signal?: AbortSignal,
): SessionBoundConfig {
  return {
    expectedAuthSessionVersion: sessionVersion,
    signal,
  };
}

function validatePreferences(data: UserPreferences): UserPreferences {
  if (!isLanguage(data?.preferred_language)) {
    throw new Error("The server returned an invalid language preference.");
  }

  return data;
}

async function getPreferences(
  sessionVersion: number,
  signal?: AbortSignal,
): Promise<UserPreferences> {
  const response = await apiClient.get<UserPreferences>(
    API_ENDPOINTS.auth.preferences,
    requestConfig(sessionVersion, signal),
  );

  return validatePreferences(response.data);
}

async function updateLanguage(
  language: Language,
  sessionVersion: number,
  signal?: AbortSignal,
): Promise<UserPreferences> {
  const response = await apiClient.patch<UserPreferences>(
    API_ENDPOINTS.auth.preferences,
    { preferred_language: language },
    requestConfig(sessionVersion, signal),
  );

  return validatePreferences(response.data);
}

export const settingsService = {
  getPreferences,
  updateLanguage,
};
