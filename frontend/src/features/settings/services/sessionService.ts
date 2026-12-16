import type { AxiosRequestConfig } from "axios";
import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { getAuthSessionVersion, getAuthSessionId } from "@/auth/tokenStore";

export interface PersonalSession {
  id: string;
  current: boolean;
  browser: string;
  operating_system: string;
  started_at: string;
  last_issued_at: string;
  expires_at: string;
}
function assertCurrent(version: number) {
  if (getAuthSessionVersion() !== version)
    throw new Error("Authentication session changed.");
}
function config(
  version: number,
  signal?: AbortSignal,
): AxiosRequestConfig & { expectedAuthSessionVersion: number } {
  return { expectedAuthSessionVersion: version, signal };
}
export const sessionService = {
  async list(
    version: number,
    signal?: AbortSignal,
  ): Promise<PersonalSession[]> {
    assertCurrent(version);
    const response = await apiClient.get<{ sessions: PersonalSession[] }>(
      API_ENDPOINTS.auth.sessions,
      config(version, signal),
    );
    assertCurrent(version);
    const rows = response.data?.sessions;
    if (
      !Array.isArray(rows) ||
      !rows.every(
        (row) =>
          row &&
          typeof row.id === "string" &&
          typeof row.current === "boolean" &&
          [
            row.browser,
            row.operating_system,
            row.started_at,
            row.last_issued_at,
            row.expires_at,
          ].every((value) => typeof value === "string"),
      ) ||
      rows.filter((row) => row.current).length !== 1 ||
      !rows.some((row) => row.current && row.id === getAuthSessionId())
    ) {
      throw new Error("Invalid session response.");
    }
    return rows;
  },
  async revoke(id: string | null, version: number): Promise<void> {
    assertCurrent(version);
    if (id !== null && id === getAuthSessionId())
      throw new Error("Cannot revoke current session here.");
    await apiClient.delete(
      id === null
        ? API_ENDPOINTS.auth.otherSessions
        : API_ENDPOINTS.auth.session(id),
      config(version),
    );
    assertCurrent(version);
  },
};
