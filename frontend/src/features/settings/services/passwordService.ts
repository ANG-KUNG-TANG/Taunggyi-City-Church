import type { AxiosRequestConfig } from "axios";
import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { getAuthSessionVersion } from "@/auth/tokenStore";

export interface PasswordChangePayload {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

export const passwordService = {
  async change(
    payload: PasswordChangePayload,
    sessionVersion: number,
  ): Promise<void> {
    if (getAuthSessionVersion() !== sessionVersion) {
      throw new Error("The authentication session has changed.");
    }
    const config: AxiosRequestConfig & { expectedAuthSessionVersion: number } =
      {
        expectedAuthSessionVersion: sessionVersion,
      };
    await apiClient.post(API_ENDPOINTS.auth.password, payload, config);
    if (getAuthSessionVersion() !== sessionVersion) {
      throw new Error("The authentication session has changed.");
    }
  },
};
