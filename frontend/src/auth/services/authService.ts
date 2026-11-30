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
  invalidatePendingTokenUpdates,
  setAuthTokens,
} from "@/auth/tokenStore";

function mapTokenResponse(data: TokenResponse): AuthTokens {
  return {
    accessToken: data.access_token,
    expiresIn: data.expires_in,
    expiresAt: data.expires_at,
  };
}

async function login(credentials: LoginRequest): Promise<TokenResponse> {
  const headers = await getCookieAuthHeaders();

  const response = await apiClient.post<TokenResponse>(
    API_ENDPOINTS.auth.login,
    credentials,
    { headers },
  );

  setAuthTokens(mapTokenResponse(response.data));

  return response.data;
}

let restorePromise: Promise<TokenResponse> | null = null;

function restoreSession(): Promise<TokenResponse> {
  if (restorePromise) {
    return restorePromise;
  }

  const expectedVersion = getAuthSessionVersion();

  const operation = (async () => {
    const headers = await getCookieAuthHeaders();

    const response = await refreshClient.post<TokenResponse>(
      API_ENDPOINTS.auth.refresh,
      {},
      { headers },
    );

    if (getAuthSessionVersion() !== expectedVersion) {
      throw new Error(
        "The authentication session changed during restoration.",
      );
    }

    setAuthTokens(mapTokenResponse(response.data));

    return response.data;
  })();

  restorePromise = operation.finally(() => {
    if (restorePromise === wrappedPromise) {
      restorePromise = null;
    }
  });

  const wrappedPromise = restorePromise;

  return wrappedPromise;
}

async function logout(): Promise<LogoutResponse> {
  invalidatePendingTokenUpdates();

  try {
    const headers = await getCookieAuthHeaders();

    const response = await apiClient.post<LogoutResponse>(
      API_ENDPOINTS.auth.logout,
      {},
      { headers },
    );

    return response.data;
  } finally {
    clearAuthTokens();
  }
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