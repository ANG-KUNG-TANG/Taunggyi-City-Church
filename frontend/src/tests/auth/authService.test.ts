import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient, refreshClient } from "@/api/client";
import { getCookieAuthHeaders } from "@/api/csrf";
import type { TokenResponse } from "@/auth/auth.types";
import { authService } from "@/auth/services/authService";
import {
  clearAuthTokens,
  getAccessToken,
  setAuthTokens,
} from "@/auth/tokenStore";

vi.mock("@/api/csrf", () => ({ getCookieAuthHeaders: vi.fn() }));

const headers = { "X-CSRFToken": "test", "X-Auth-Transport": "cookie" };
const credentials = { email: "pastor@example.com", password: "test-password" };
const response: TokenResponse = {
  access_token: "new-token",
  token_type: "bearer",
  expires_in: 900,
  expires_at: "2026-12-09T12:00:00Z",
  session_id: "session-1",
  user: { id: "user-1", email: credentials.email, roles: ["PASTOR"] },
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

beforeEach(() => {
  clearAuthTokens();
  vi.mocked(getCookieAuthHeaders).mockReset().mockResolvedValue(headers);
});
afterEach(() => {
  vi.restoreAllMocks();
  clearAuthTokens();
});

describe("authentication service lifecycle", () => {
  it("logs in with cookie transport and establishes an access token", async () => {
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: response });
    await expect(authService.login(credentials)).resolves.toEqual(response);
    expect(post).toHaveBeenCalledExactlyOnceWith("/auth/login/", credentials, {
      headers,
    });
    expect(getAccessToken()).toBe(response.access_token);
  });

  it("rejects a malformed login response without storing a token", async () => {
    vi.spyOn(apiClient, "post").mockResolvedValue({
      data: { ...response, user: null },
    });
    await expect(authService.login(credentials)).rejects.toThrow(
      "invalid authentication response",
    );
    expect(getAccessToken()).toBeNull();
  });

  it("coalesces simultaneous session restoration requests", async () => {
    const post = vi
      .spyOn(refreshClient, "post")
      .mockResolvedValue({ data: response });
    const first = authService.restoreSession();
    const second = authService.restoreSession();
    expect(first).toBe(second);
    await expect(Promise.all([first, second])).resolves.toEqual([
      response,
      response,
    ]);
    expect(post).toHaveBeenCalledExactlyOnceWith(
      "/auth/refresh/",
      {},
      { headers },
    );
    expect(getAccessToken()).toBe(response.access_token);
  });

  it("does not dispatch login after its session changes during CSRF initialization", async () => {
    const started = deferred<void>();
    const release = deferred<Record<string, string>>();
    vi.mocked(getCookieAuthHeaders).mockImplementationOnce(() => {
      started.resolve();
      return release.promise;
    });
    const post = vi.spyOn(apiClient, "post");
    const pending = authService.login(credentials);
    const rejection = expect(pending).rejects.toThrow(
      "authentication session has changed",
    );
    await started.promise;
    authService.clearSession();
    release.resolve(headers);
    await rejection;
    expect(post).not.toHaveBeenCalled();
    expect(getAccessToken()).toBeNull();
  });

  it("does not install an obsolete login result and sends logout afterward", async () => {
    const started = deferred<void>();
    const release = deferred<{ data: TokenResponse }>();
    const post = vi
      .spyOn(apiClient, "post")
      .mockImplementationOnce(() => {
        started.resolve();
        return release.promise as never;
      })
      .mockResolvedValueOnce({ data: { detail: "Logged out" } });
    const login = authService.login(credentials);
    const rejection = expect(login).rejects.toThrow(
      "authentication session has changed",
    );
    await started.promise;
    const logout = authService.logout();
    expect(post).toHaveBeenCalledTimes(1);
    release.resolve({ data: response });
    await rejection;
    await expect(logout).resolves.toEqual({ detail: "Logged out" });
    expect(post).toHaveBeenLastCalledWith(
      "/auth/logout/cookie/",
      {},
      { headers },
    );
    expect(getAccessToken()).toBeNull();
  });

  it("clears local tokens even if the current logout fails", async () => {
    setAuthTokens({
      accessToken: "old-token",
      expiresAt: response.expires_at,
      expiresIn: 900,
    });
    vi.spyOn(apiClient, "post").mockRejectedValue(new Error("Network error"));
    await expect(authService.logout()).rejects.toThrow("Network error");
    expect(getAccessToken()).toBeNull();
  });

  it("does not clear a newer session when an obsolete logout finishes", async () => {
    const started = deferred<void>();
    const release = deferred<{ data: { detail: string } }>();
    vi.spyOn(apiClient, "post").mockImplementationOnce(() => {
      started.resolve();
      return release.promise as never;
    });
    const logout = authService.logout();
    const rejection = expect(logout).rejects.toThrow(
      "authentication session has changed",
    );
    await started.promise;
    setAuthTokens({
      accessToken: "newer-token",
      expiresAt: response.expires_at,
      expiresIn: 900,
    });
    release.resolve({ data: { detail: "Logged out" } });
    await rejection;
    expect(getAccessToken()).toBe("newer-token");
  });
});

it("binds cookie logout to the session returned by login", async () => {
  const post = vi
    .spyOn(apiClient, "post")
    .mockResolvedValueOnce({ data: response })
    .mockResolvedValueOnce({ data: { detail: "Logged out" } });
  await authService.login(credentials);
  await authService.logout();
  expect(post).toHaveBeenLastCalledWith(
    "/auth/logout/cookie/",
    { session_id: response.session_id },
    { headers },
  );
  expect(getAccessToken()).toBeNull();
});
