import {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import "@/api/interceptors";
import { apiClient, refreshClient } from "@/api/client";
import { getCookieAuthHeaders } from "@/api/csrf";
import { authService } from "@/auth/services/authService";
import type { AuthTokens, TokenResponse } from "@/auth/auth.types";
import {
  clearAuthTokens,
  getAccessToken,
  getAuthSessionVersion,
  setAuthTokens,
} from "@/auth/tokenStore";
import { settingsService } from "@/features/settings/services/settingsService";

vi.mock("@/api/csrf", () => ({
  getCookieAuthHeaders: vi.fn().mockResolvedValue({
    "X-CSRFToken": "test-csrf-token",
    "X-Auth-Transport": "cookie",
  }),
}));

const initialTokens: AuthTokens = {
  accessToken: "access-old",
  expiresIn: 900,
  expiresAt: "2026-12-01T00:00:00Z",
};

const refreshedTokens: AuthTokens = {
  accessToken: "access-new",
  expiresIn: 900,
  expiresAt: "2026-12-01T00:15:00Z",
};

const refreshedResponse: TokenResponse = {
  access_token: refreshedTokens.accessToken,
  token_type: "bearer",
  expires_in: refreshedTokens.expiresIn,
  expires_at: refreshedTokens.expiresAt,
  session_id: "session-1",
  user: {
    id: "user-1",
    email: "pastor@example.com",
    roles: ["PASTOR"],
  },
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

function makeResponse<T>(
  config: InternalAxiosRequestConfig,
  status: number,
  data: T,
): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: status === 200 ? "OK" : "Unauthorized",
    headers: {},
    config,
  };
}

function reject401(config: InternalAxiosRequestConfig): never {
  const response = makeResponse(config, 401, {
    detail: "Unauthorized",
  });

  throw new AxiosError(
    "Request failed with status code 401",
    "ERR_BAD_REQUEST",
    config,
    undefined,
    response,
  );
}

function installAdapter(
  handler: (config: InternalAxiosRequestConfig) => Promise<AxiosResponse>,
): void {
  const adapter: AxiosAdapter = async (config) => handler(config);

  apiClient.defaults.adapter = adapter;
}

describe("API authentication interceptors", () => {
  beforeEach(() => {
    clearAuthTokens();
    setAuthTokens(initialTokens);

    // Keep these tests deterministic and exercise the in-tab
    // refresh coordination independently of browser Web Locks.
    Object.defineProperty(navigator, "locks", {
      configurable: true,
      value: undefined,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearAuthTokens();
  });

  it("shares one cookie-based refresh request between concurrent 401 responses", async () => {
    const refreshSpy = vi
      .spyOn(refreshClient, "post")
      .mockResolvedValue(
        makeResponse(
          {} as InternalAxiosRequestConfig,
          200,
          refreshedResponse,
        ) as never,
      );

    installAdapter(async (config) => {
      const authorization = config.headers.get("Authorization");

      if (authorization === "Bearer access-new") {
        return makeResponse(config, 200, { success: true });
      }

      return reject401(config);
    });

    const [first, second] = await Promise.all([
      apiClient.get("/protected/"),
      apiClient.get("/protected/"),
    ]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(refreshSpy).toHaveBeenCalledWith(
      "/auth/refresh/",
      {},
      expect.objectContaining({
        headers: expect.objectContaining({
          "X-CSRFToken": "test-csrf-token",
          "X-Auth-Transport": "cookie",
        }),
      }),
    );
    expect(getAccessToken()).toBe("access-new");
  });

  it("does not restore tokens when logout occurs during refresh", async () => {
    const pendingRefresh = deferred<AxiosResponse<TokenResponse>>();
    const refreshStarted = deferred<void>();

    const refreshSpy = vi
      .spyOn(refreshClient, "post")
      .mockImplementation(() => {
        refreshStarted.resolve();
        return pendingRefresh.promise as never;
      });

    installAdapter(async (config) => {
      if (config.url?.includes("/auth/logout/")) {
        return makeResponse(config, 200, {
          detail: "Successfully logged out.",
        });
      }

      return reject401(config);
    });

    const protectedRequest = apiClient.get("/protected/");

    await refreshStarted.promise;

    await authService.logout();

    pendingRefresh.resolve(
      makeResponse({} as InternalAxiosRequestConfig, 200, refreshedResponse),
    );

    await expect(protectedRequest).rejects.toThrow(
      "authentication session changed",
    );

    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
  });

  it("does not expire a newer login when an old refresh fails", async () => {
    const pendingRefresh = deferred<AxiosResponse<TokenResponse>>();
    const refreshStarted = deferred<void>();

    vi.spyOn(refreshClient, "post").mockImplementation(() => {
      refreshStarted.resolve();
      return pendingRefresh.promise as never;
    });

    installAdapter(async (config) => reject401(config));

    const protectedRequest = apiClient.get("/protected/");

    await refreshStarted.promise;

    const newerTokens: AuthTokens = {
      ...initialTokens,
      accessToken: "access-new-login",
    };

    setAuthTokens(newerTokens);

    pendingRefresh.reject(new Error("Refresh failed"));

    await expect(protectedRequest).rejects.toThrow("Refresh failed");

    expect(getAccessToken()).toBe("access-new-login");
  });

  it("does not attempt token refresh when logout returns 401", async () => {
    const refreshSpy = vi.spyOn(refreshClient, "post");

    installAdapter(async (config) => reject401(config));

    await expect(authService.logout()).rejects.toBeInstanceOf(AxiosError);

    expect(refreshSpy).not.toHaveBeenCalled();
    expect(getAccessToken()).toBeNull();
  });

  it("rejects a preference request bound to an obsolete session", async () => {
    const previousVersion = getAuthSessionVersion();

    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) =>
      makeResponse(config, 200, {
        preferred_language: "my",
      }),
    );

    installAdapter(adapter);

    setAuthTokens({
      ...initialTokens,
      accessToken: "another-account-token",
    });

    await expect(
      settingsService.updateLanguage("my", previousVersion),
    ).rejects.toThrow("authentication session has changed");

    expect(adapter).not.toHaveBeenCalled();
  });

  it("does not refresh an obsolete preference request under another account", async () => {
    const started = deferred<void>();
    const release = deferred<void>();

    const refreshSpy = vi.spyOn(refreshClient, "post");

    installAdapter(async (config) => {
      started.resolve();
      await release.promise;

      return reject401(config);
    });

    const pending = settingsService.updateLanguage(
      "my",
      getAuthSessionVersion(),
    );

    const rejection = expect(pending).rejects.toBeInstanceOf(AxiosError);

    await started.promise;

    setAuthTokens({
      ...initialTokens,
      accessToken: "another-account-token",
    });

    release.resolve();

    await rejection;

    expect(refreshSpy).not.toHaveBeenCalled();

    expect(getAccessToken()).toBe("another-account-token");
  });

  it("does not retry an ordinary request from an earlier account", async () => {
    const started = deferred<void>();
    const release = deferred<void>();
    const refreshSpy = vi.spyOn(refreshClient, "post");
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      started.resolve();
      await release.promise;
      return reject401(config);
    });
    installAdapter(adapter);

    const pending = apiClient.get("/members/");
    const rejection = expect(pending).rejects.toBeInstanceOf(AxiosError);
    await started.promise;
    setAuthTokens({ ...initialTokens, accessToken: "another-account-token" });
    release.resolve();
    await rejection;

    expect(adapter).toHaveBeenCalledTimes(1);
    expect(refreshSpy).not.toHaveBeenCalled();
    expect(getAccessToken()).toBe("another-account-token");
  });

  it("discards an ordinary successful response from a previous session", async () => {
    const started = deferred<void>();
    const release = deferred<void>();
    installAdapter(async (config) => {
      started.resolve();
      await release.promise;
      return makeResponse(config, 200, { privateRecord: "old session" });
    });
    const pending = apiClient.get("/attendance/");
    const rejection = expect(pending).rejects.toThrow(
      "authentication session has changed",
    );
    await started.promise;
    clearAuthTokens();
    release.resolve();
    await rejection;
    expect(getAccessToken()).toBeNull();
  });

  it("does not initiate a refresh for an anonymous 401 response", async () => {
    clearAuthTokens();
    const refreshSpy = vi.spyOn(refreshClient, "post");
    installAdapter(async (config) => reject401(config));
    await expect(apiClient.get("/protected/")).rejects.toBeInstanceOf(
      AxiosError,
    );
    expect(refreshSpy).not.toHaveBeenCalled();
    expect(getAccessToken()).toBeNull();
  });

  it("does not refresh or retry a forbidden response", async () => {
    const refreshSpy = vi.spyOn(refreshClient, "post");
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError(
        "Forbidden",
        "ERR_BAD_REQUEST",
        config,
        undefined,
        makeResponse(config, 403, { detail: "Forbidden" }),
      );
    });
    installAdapter(adapter);
    await expect(apiClient.get("/protected/")).rejects.toMatchObject({
      response: { status: 403 },
    });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(refreshSpy).not.toHaveBeenCalled();
    expect(getAccessToken()).toBe(initialTokens.accessToken);
  });

  it("does not send a stale refresh after asynchronous CSRF initialization", async () => {
    const started = deferred<void>();
    const release = deferred<Record<string, string>>();
    vi.mocked(getCookieAuthHeaders).mockImplementationOnce(() => {
      started.resolve();
      return release.promise;
    });
    const refreshSpy = vi.spyOn(refreshClient, "post");
    installAdapter(async (config) => reject401(config));
    const pending = apiClient.get("/protected/");
    const rejection = expect(pending).rejects.toThrow(
      "authentication session changed before refresh",
    );
    await started.promise;
    setAuthTokens({ ...initialTokens, accessToken: "another-account-token" });
    release.resolve({
      "X-CSRFToken": "test-csrf-token",
      "X-Auth-Transport": "cookie",
    });
    await rejection;
    expect(refreshSpy).not.toHaveBeenCalled();
    expect(getAccessToken()).toBe("another-account-token");
  });
});

it("rejects a refresh response belonging to another browser session", async () => {
  clearAuthTokens();
  const previousAdapter = apiClient.defaults.adapter;
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: undefined,
  });
  setAuthTokens({ ...initialTokens, sessionId: "original-session" });
  const refresh = vi
    .spyOn(refreshClient, "post")
    .mockResolvedValue(
      makeResponse({} as InternalAxiosRequestConfig, 200, refreshedResponse),
    );
  const adapter = vi.fn(async (config: InternalAxiosRequestConfig) =>
    reject401(config),
  );
  installAdapter(adapter);
  try {
    await expect(apiClient.get("/protected/")).rejects.toThrow(
      "authentication session changed during refresh",
    );
    expect(refresh).toHaveBeenCalledWith(
      "/auth/refresh/",
      { session_id: "original-session" },
      expect.objectContaining({ headers: expect.any(Object) }),
    );
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
  } finally {
    apiClient.defaults.adapter = previousAdapter;
    vi.restoreAllMocks();
    clearAuthTokens();
  }
});
