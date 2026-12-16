import type { AxiosRequestConfig } from "axios";
import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { getAuthSessionVersion } from "@/auth/tokenStore";

export const eventKinds = [
  "login_success",
  "login_failed",
  "logout",
  "password_changed",
  "session_revoked",
  "other_sessions_revoked",
] as const;
export type EventKind = (typeof eventKinds)[number];
export type HistoryFilters = {
  kind: EventKind | "all";
  days: 7 | 30 | 90;
  page: number;
};
export interface SecurityEvent {
  id: string;
  kind: EventKind;
  browser: string;
  operating_system: string;
  count: number;
  occurred_at: string;
}
export interface SecurityHistory {
  page: number;
  page_count: number;
  total: number;
  events: SecurityEvent[];
}
function assertCurrent(version: number) {
  if (getAuthSessionVersion() !== version)
    throw new Error("Authentication session changed.");
}
function isEvent(row: SecurityEvent): boolean {
  return Boolean(
    row &&
    typeof row.id === "string" &&
    eventKinds.includes(row.kind) &&
    typeof row.browser === "string" &&
    typeof row.operating_system === "string" &&
    Number.isSafeInteger(row.count) &&
    row.count > 0 &&
    typeof row.occurred_at === "string" &&
    Number.isFinite(Date.parse(row.occurred_at)),
  );
}
export const securityHistoryService = {
  async list(
    filters: HistoryFilters,
    version: number,
    signal?: AbortSignal,
  ): Promise<SecurityHistory> {
    assertCurrent(version);
    const config: AxiosRequestConfig & { expectedAuthSessionVersion: number } =
      { params: filters, signal, expectedAuthSessionVersion: version };
    const { data } = await apiClient.get<SecurityHistory>(
      API_ENDPOINTS.auth.securityHistory,
      config,
    );
    assertCurrent(version);
    if (
      !data ||
      !Array.isArray(data.events) ||
      data.events.length > 10 ||
      !data.events.every(isEvent) ||
      ![data.page, data.page_count, data.total].every(Number.isSafeInteger) ||
      data.page < 1 ||
      data.page_count < data.page ||
      data.total < 0
    ) {
      throw new Error("Invalid security history response.");
    }
    return data;
  },
};
