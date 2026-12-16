import type { AxiosRequestConfig } from "axios";
import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { getAuthSessionVersion } from "@/auth/tokenStore";

export interface PersonalProfile {
  id: string;
  first_name: string;
  last_name: string;
  display_name: string;
  phone_number: string;
  biography: string;
  created_at: string;
  is_active: boolean;
}

export const editableProfileFields = [
  "first_name",
  "last_name",
  "display_name",
  "phone_number",
  "biography",
] as const;
export type EditableProfile = Pick<
  PersonalProfile,
  (typeof editableProfileFields)[number]
>;
export type ProfileChanges = Partial<EditableProfile>;

type SessionConfig = AxiosRequestConfig & {
  expectedAuthSessionVersion: number;
};

function requestConfig(session: number, signal?: AbortSignal): SessionConfig {
  if (getAuthSessionVersion() !== session) throw new Error("Session changed.");
  return { expectedAuthSessionVersion: session, signal };
}

function validate(
  data: PersonalProfile,
  accountId: string,
  session: number,
): PersonalProfile {
  if (
    getAuthSessionVersion() !== session ||
    data?.id !== accountId ||
    editableProfileFields.some((field) => typeof data[field] !== "string") ||
    typeof data.created_at !== "string" ||
    !Number.isFinite(Date.parse(data.created_at)) ||
    typeof data.is_active !== "boolean"
  ) {
    throw new Error("Invalid profile response or changed session.");
  }
  return data;
}

export const profileService = {
  async get(accountId: string, session: number, signal?: AbortSignal) {
    const response = await apiClient.get<PersonalProfile>(
      API_ENDPOINTS.auth.profile,
      requestConfig(session, signal),
    );
    return validate(response.data, accountId, session);
  },
  async update(accountId: string, session: number, changes: ProfileChanges) {
    const response = await apiClient.patch<PersonalProfile>(
      API_ENDPOINTS.auth.profile,
      changes,
      requestConfig(session),
    );
    return validate(response.data, accountId, session);
  },
};
