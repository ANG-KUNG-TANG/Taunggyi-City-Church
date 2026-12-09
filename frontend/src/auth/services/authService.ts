import { apiClient, refreshClient } from "@/api/client";
import { getCookieAuthHeaders } from "@/api/csrf";
import { API_ENDPOINTS } from "@/api/endpoints";
import type {
  AuthTokens,
  LoginRequest,
  LogoutResponse,
  TokenResponse,
} from "@/auth/auth.types";
import {
  clearAuthTokens,
  getAuthSessionVersion,
  getAuthSessionId,
  invalidatePendingTokenUpdates,
  setAuthTokens,
} from "@/auth/tokenStore";

function mapTokenResponse(data: TokenResponse): AuthTokens {
  if (
    !data ||
    typeof data.access_token !== "string" ||
    !data.access_token ||
    typeof data.session_id !== "string" ||
    !data.session_id ||
    typeof data.expires_at !== "string" ||
    !data.expires_at ||
    !Number.isFinite(data.expires_in) ||
    data.expires_in <= 0 ||
    typeof data.user?.id !== "string" ||
    !data.user.id ||
    typeof data.user.email !== "string" ||
    !Array.isArray(data.user.roles) ||
    !data.user.roles.every((role) => typeof role === "string")
  ) {
    throw new Error("The server returned an invalid authentication response.");
  }
  return {
    accessToken: data.access_token,
    sessionId: data.session_id,
    expiresIn: data.expires_in,
    expiresAt: data.expires_at,
  };
}

function assertCurrent(expectedVersion: number): void {
  if (getAuthSessionVersion() !== expectedVersion) {
    throw new Error("The authentication session has changed.");
  }
}

// Serialize cookie-changing lifecycle calls in this tab. A newer intent
// invalidates older results immediately, even while a request is in flight.
let transitionTail: Promise<void> = Promise.resolve();
function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const result = transitionTail.then(() =>
    navigator.locks
      ? navigator.locks.request("tcc-auth-refresh", operation)
      : operation(),
  );
  transitionTail = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

function login(credentials: LoginRequest): Promise<TokenResponse> {
  clearAuthTokens();
  const expectedVersion = getAuthSessionVersion();
  return enqueue(async () => {
    assertCurrent(expectedVersion);
    const headers = await getCookieAuthHeaders();
    assertCurrent(expectedVersion);
    const response = await apiClient.post<TokenResponse>(
      API_ENDPOINTS.auth.login,
      credentials,
      { headers },
    );
    assertCurrent(expectedVersion);
    setAuthTokens(mapTokenResponse(response.data));
    return response.data;
  });
}

let restoreOperation: {
  version: number;
  promise: Promise<TokenResponse>;
} | null = null;

function restoreSession(): Promise<TokenResponse> {
  const expectedVersion = getAuthSessionVersion();
  if (restoreOperation?.version === expectedVersion) {
    return restoreOperation.promise;
  }
  const operation = enqueue(async () => {
    assertCurrent(expectedVersion);
    const headers = await getCookieAuthHeaders();
    assertCurrent(expectedVersion);
    const response = await refreshClient.post<TokenResponse>(
      API_ENDPOINTS.auth.refresh,
      {},
      { headers },
    );
    assertCurrent(expectedVersion);
    setAuthTokens(mapTokenResponse(response.data));
    return response.data;
  });
  const promise = operation.finally(() => {
    if (restoreOperation?.promise === promise) {
      restoreOperation = null;
    }
  });
  restoreOperation = { version: expectedVersion, promise };
  return promise;
}

function logout(): Promise<LogoutResponse> {
  const sessionId = getAuthSessionId();
  invalidatePendingTokenUpdates();
  const expectedVersion = getAuthSessionVersion();
  return enqueue(async () => {
    try {
      assertCurrent(expectedVersion);
      const headers = await getCookieAuthHeaders();
      assertCurrent(expectedVersion);
      const response = await apiClient.post<LogoutResponse>(
        API_ENDPOINTS.auth.cookieLogout,
        sessionId ? { session_id: sessionId } : {},
        { headers },
      );
      assertCurrent(expectedVersion);
      return response.data;
    } finally {
      if (getAuthSessionVersion() === expectedVersion) {
        clearAuthTokens();
      }
    }
  });
}

function clearSession(): void {
  clearAuthTokens();
}

export const authService = {
  login,
  logout,
  restoreSession,
  clearSession,
};
