import type { AxiosRequestConfig } from "axios";
import { apiClient } from "@/api/client";
import { getAuthSessionVersion } from "@/auth/tokenStore";

export function assertFinanceSession(session: number): void {
  if (session !== getAuthSessionVersion()) {
    throw new Error("The financial request is no longer current.");
  }
}

// Capture the session synchronously, before Axios runs its request interceptor.
// The interceptor also checks this version before a request or 401 retry.
async function boundRequest<T>(
  send: (
    config: AxiosRequestConfig & { expectedAuthSessionVersion: number },
  ) => Promise<T>,
  config?: AxiosRequestConfig,
): Promise<T> {
  const session = getAuthSessionVersion();
  const response = await send({
    ...config,
    expectedAuthSessionVersion: session,
  });
  assertFinanceSession(session);
  return response;
}

export const financeHttp = {
  get<T>(url: string, config?: AxiosRequestConfig) {
    return boundRequest((bound) => apiClient.get<T>(url, bound), config);
  },
  post<T>(url: string, payload: unknown) {
    return boundRequest((bound) => apiClient.post<T>(url, payload, bound));
  },
  patch<T>(url: string, payload: unknown) {
    return boundRequest((bound) => apiClient.patch<T>(url, payload, bound));
  },
};
