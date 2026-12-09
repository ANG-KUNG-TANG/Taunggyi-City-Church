import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/auth/AuthProvider";
import { useAuth } from "@/auth/hooks/useAuth";
import type { AuthUser, TokenResponse } from "@/auth/auth.types";
import { authService } from "@/auth/services/authService";
import { clearAuthTokens, expireAuthSession } from "@/auth/tokenStore";

const credentials = { email: "pastor@example.com", password: "test-password" };
const session: TokenResponse = {
  access_token: "test-token",
  token_type: "bearer",
  expires_in: 900,
  expires_at: "2026-12-09T12:00:00Z",
  session_id: "session-1",
  user: { id: "user-1", email: credentials.email, roles: ["PASTOR"] },
};
const newerSession: TokenResponse = {
  ...session,
  user: { id: "user-2", email: "admin@example.com", roles: ["ADMINISTRATOR"] },
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
function mount() {
  return renderHook(() => useAuth(), { wrapper: AuthProvider });
}

beforeEach(() => {
  clearAuthTokens();
  vi.spyOn(authService, "restoreSession").mockResolvedValue(session);
  vi.spyOn(authService, "login").mockResolvedValue(newerSession);
  vi.spyOn(authService, "logout").mockResolvedValue({ detail: "Logged out" });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  clearAuthTokens();
});

describe("authentication provider lifecycle", () => {
  it("restores the authenticated user on initialization", async () => {
    const { result } = mount();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user).toEqual(session.user);
  });

  it("finishes signed out if restoration fails", async () => {
    vi.mocked(authService.restoreSession).mockRejectedValueOnce(
      new Error("Expired"),
    );
    const clear = vi.spyOn(authService, "clearSession");
    const { result } = mount();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(clear).toHaveBeenCalledOnce();
  });

  it("ignores a stale restoration failure after a newer login", async () => {
    const restore = deferred<TokenResponse>();
    vi.mocked(authService.restoreSession).mockReturnValueOnce(restore.promise);
    const clear = vi.spyOn(authService, "clearSession");
    const { result } = mount();
    await act(async () => {
      await result.current.login(credentials);
    });
    await act(async () => {
      restore.reject(new Error("Obsolete"));
    });
    expect(result.current.user).toEqual(newerSession.user);
    expect(result.current.isAuthenticated).toBe(true);
    expect(clear).not.toHaveBeenCalled();
  });

  it("ignores a late login result after logout", async () => {
    const login = deferred<TokenResponse>();
    vi.mocked(authService.login).mockReturnValueOnce(login.promise);
    const { result } = mount();
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    let pending!: Promise<AuthUser>;
    act(() => {
      pending = result.current.login(credentials);
    });
    const rejected = expect(pending).rejects.toThrow(
      "authentication session has changed",
    );
    await act(async () => {
      await result.current.logout();
    });
    await act(async () => {
      login.resolve(newerSession);
      await rejected;
    });
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it("finishes signed out even when logout fails", async () => {
    vi.mocked(authService.logout).mockRejectedValueOnce(
      new Error("Network error"),
    );
    const { result } = mount();
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    await act(async () => {
      await expect(result.current.logout()).rejects.toThrow("Network error");
    });
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it("responds to session expiration without restoring stale user state", async () => {
    const restore = deferred<TokenResponse>();
    vi.mocked(authService.restoreSession).mockReturnValueOnce(restore.promise);
    const { result } = mount();
    act(() => {
      expireAuthSession();
    });
    await act(async () => {
      restore.resolve(session);
    });
    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.isLoading).toBe(false);
  });
});
