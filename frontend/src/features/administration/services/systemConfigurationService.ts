import { isAxiosError } from "axios";
import type { AxiosRequestConfig } from "axios";

import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { getAuthSessionVersion } from "@/auth/tokenStore";

import type {
  ChurchInformationConfiguration,
  ChurchInformationWritePayload,
  SystemConfiguration,
} from "../types/systemConfiguration.types";

type SessionBoundConfig = AxiosRequestConfig & {
  expectedAuthSessionVersion: number;
};

function requestConfig(
  sessionVersion: number,
  signal?: AbortSignal,
): SessionBoundConfig {
  if (getAuthSessionVersion() !== sessionVersion) {
    throw new Error("The authentication session has changed.");
  }
  return { expectedAuthSessionVersion: sessionVersion, signal };
}

function assertSession(sessionVersion: number) {
  if (getAuthSessionVersion() !== sessionVersion) {
    throw new Error("The authentication session has changed.");
  }
}

export const systemConfigurationService = {
  async getOverview(
    sessionVersion: number,
    signal?: AbortSignal,
  ): Promise<SystemConfiguration> {
    const response = await apiClient.get<SystemConfiguration>(
      API_ENDPOINTS.administration.configuration,
      requestConfig(sessionVersion, signal),
    );
    assertSession(sessionVersion);
    return response.data;
  },

  async getInformation(
    sessionVersion: number,
    signal?: AbortSignal,
  ): Promise<ChurchInformationConfiguration | null> {
    try {
      const response = await apiClient.get<ChurchInformationConfiguration>(
        API_ENDPOINTS.administration.churchInformation,
        requestConfig(sessionVersion, signal),
      );
      assertSession(sessionVersion);
      return response.data;
    } catch (error) {
      assertSession(sessionVersion);
      if (isAxiosError(error) && error.response?.status === 404) {
        return null;
      }
      throw error;
    }
  },

  async saveInformation(
    payload: ChurchInformationWritePayload,
    sessionVersion: number,
  ): Promise<ChurchInformationConfiguration> {
    const response = await apiClient.put<ChurchInformationConfiguration>(
      API_ENDPOINTS.administration.churchInformation,
      payload,
      requestConfig(sessionVersion),
    );
    // A successful write may finish while an account is signing out.
    // The caller invalidates public data but only updates the private
    // cache if its original session is still current.
    return response.data;
  },
};
