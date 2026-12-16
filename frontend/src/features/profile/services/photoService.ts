import type { AxiosRequestConfig } from "axios";
import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { getAuthSessionVersion } from "@/auth/tokenStore";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export interface PersonalPhoto {
  id: string;
  photo: string | null;
}
type SessionConfig = AxiosRequestConfig & {
  expectedAuthSessionVersion: number;
};

function config(session: number, signal?: AbortSignal): SessionConfig {
  if (getAuthSessionVersion() !== session) throw new Error("Session changed.");
  return { expectedAuthSessionVersion: session, signal };
}

function validate(
  data: PersonalPhoto,
  accountId: string,
  session: number,
): PersonalPhoto {
  if (
    getAuthSessionVersion() !== session ||
    data?.id !== accountId ||
    (data.photo !== null &&
      (typeof data.photo !== "string" ||
        data.photo.length > 349528 ||
        !/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(data.photo)))
  ) {
    throw new Error("Invalid photo response or changed session.");
  }
  return data;
}

export function photoSrc(photo?: PersonalPhoto): string | undefined {
  return photo?.photo ? `data:image/jpeg;base64,${photo.photo}` : undefined;
}

export const photoService = {
  async get(accountId: string, session: number, signal?: AbortSignal) {
    const response = await apiClient.get<PersonalPhoto>(
      API_ENDPOINTS.auth.profilePhoto,
      config(session, signal),
    );
    return validate(response.data, accountId, session);
  },
  async upload(accountId: string, session: number, file: File) {
    const form = new FormData();
    form.append("photo", file);
    const response = await apiClient.put<PersonalPhoto>(
      API_ENDPOINTS.auth.profilePhoto,
      form,
      {
        ...config(session),
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return validate(response.data, accountId, session);
  },
  async remove(accountId: string, session: number) {
    const response = await apiClient.delete<PersonalPhoto>(
      API_ENDPOINTS.auth.profilePhoto,
      config(session),
    );
    return validate(response.data, accountId, session);
  },
};
