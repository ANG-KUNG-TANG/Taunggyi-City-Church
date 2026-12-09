import type { AxiosError, InternalAxiosRequestConfig } from "axios";

import { apiClient, refreshClient } from "@/api/client";
import { getCookieAuthHeaders } from "@/api/csrf";
import { API_ENDPOINTS } from "@/api/endpoints";
import type { AuthTokens, TokenResponse } from "@/auth/auth.types";
import {
  expireAuthSession,
  getAccessToken,
  getAuthSessionVersion,
  getAuthSessionId,
  updateAuthTokensForSession,
} from "@/auth/tokenStore";

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  retryAttempted?: boolean;
  expectedAuthSessionVersion?: number;
  requestSessionVersion?: number;
  requestHadAccessToken?: boolean;
}

interface RefreshOperation {
  sessionVersion: number;
  promise: Promise<AuthTokens>;
}

const REFRESH_LOCK_NAME = "tcc-auth-refresh";

let refreshOperation: RefreshOperation | null = null;
let interceptorsInstalled = false;

function isAuthenticationRequest(url: string): boolean {
  return [
    API_ENDPOINTS.auth.csrf,
    API_ENDPOINTS.auth.login,
    API_ENDPOINTS.auth.refresh,
    API_ENDPOINTS.auth.logout,
  ].some((endpoint) => url.includes(endpoint));
}

function mapTokenResponse(data: TokenResponse): AuthTokens {
  if (
    !data.access_token ||
    !data.expires_at ||
    !Number.isFinite(data.expires_in) ||
    !data.user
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

async function requestNewTokens(expectedVersion: number): Promise<AuthTokens> {
  const sessionId = getAuthSessionId();
  const performRefresh = async (): Promise<AuthTokens> => {
    if (getAuthSessionVersion() !== expectedVersion) {
      throw new Error("The authentication session has changed.");
    }

    const headers = await getCookieAuthHeaders();

    // Cookie initialization is asynchronous; do not start a stale refresh.
    if (getAuthSessionVersion() !== expectedVersion) {
      throw new Error("The authentication session changed before refresh.");
    }

    const response = await refreshClient.post<TokenResponse>(
      API_ENDPOINTS.auth.refresh,
      sessionId ? { session_id: sessionId } : {},
      { headers },
    );

    if (sessionId && response.data.session_id !== sessionId) {
      throw new Error("The authentication session changed during refresh.");
    }
    const tokens = mapTokenResponse(response.data);

    const updated = updateAuthTokensForSession(tokens, expectedVersion);

    if (!updated) {
      throw new Error("The authentication session changed during refresh.");
    }

    return tokens;
  };

  if (navigator.locks) {
    return navigator.locks.request(REFRESH_LOCK_NAME, performRefresh);
  }

  // Fallback for browsers without Web Locks.
  return performRefresh();
}

function refreshTokensOnce(sessionVersion: number): Promise<AuthTokens> {
  if (refreshOperation && refreshOperation.sessionVersion === sessionVersion) {
    return refreshOperation.promise;
  }

  const operation = requestNewTokens(sessionVersion);

  const promise = operation.finally(() => {
    if (refreshOperation?.promise === promise) {
      refreshOperation = null;
    }
  });

  refreshOperation = {
    sessionVersion,
    promise,
  };

  return promise;
}

export function installApiInterceptors(): void {
  if (interceptorsInstalled) {
    return;
  }

  interceptorsInstalled = true;

  apiClient.interceptors.request.use((config) => {
    const request = config as RetryableRequestConfig;
    const accessToken = getAccessToken();

    if (
      request.expectedAuthSessionVersion !== undefined &&
      (request.expectedAuthSessionVersion !== getAuthSessionVersion() ||
        !accessToken)
    ) {
      throw new Error("The authentication session has changed.");
    }

    if (!isAuthenticationRequest(request.url ?? "")) {
      const sessionVersion = getAuthSessionVersion();
      if (request.requestSessionVersion === undefined) {
        request.requestSessionVersion = sessionVersion;
        request.requestHadAccessToken = Boolean(accessToken);
      } else if (request.requestSessionVersion !== sessionVersion) {
        throw new Error("The authentication session has changed.");
      }
    }

    if (accessToken) {
      config.headers.set("Authorization", `Bearer ${accessToken}`);
    }

    return config;
  });

  apiClient.interceptors.response.use(
    (response) => {
      const request = response.config as RetryableRequestConfig;
      if (
        request.requestSessionVersion !== undefined &&
        request.requestSessionVersion !== getAuthSessionVersion()
      ) {
        throw new Error("The authentication session has changed.");
      }
      return response;
    },
    async (error: AxiosError) => {
      const originalRequest = error.config as
        RetryableRequestConfig | undefined;

      if (
        error.response?.status !== 401 ||
        !originalRequest ||
        originalRequest.retryAttempted
      ) {
        return Promise.reject(error);
      }

      if (isAuthenticationRequest(originalRequest.url ?? "")) {
        return Promise.reject(error);
      }

      const sessionVersion = getAuthSessionVersion();

      if (
        originalRequest.requestSessionVersion !== sessionVersion ||
        !originalRequest.requestHadAccessToken ||
        !getAccessToken() ||
        originalRequest.signal?.aborted ||
        (originalRequest.expectedAuthSessionVersion !== undefined &&
          originalRequest.expectedAuthSessionVersion !== sessionVersion)
      ) {
        return Promise.reject(error);
      }
      originalRequest.retryAttempted = true;

      try {
        const tokens = await refreshTokensOnce(sessionVersion);

        if (
          getAuthSessionVersion() !== sessionVersion ||
          originalRequest.signal?.aborted
        ) {
          return Promise.reject(error);
        }

        originalRequest.headers.set(
          "Authorization",
          `Bearer ${tokens.accessToken}`,
        );

        return apiClient(originalRequest);
      } catch (refreshError) {
        expireAuthSession(sessionVersion);

        return Promise.reject(refreshError);
      }
    },
  );
}

installApiInterceptors();
