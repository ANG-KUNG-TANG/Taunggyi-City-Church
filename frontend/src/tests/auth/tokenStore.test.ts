
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthTokens } from "@/auth/auth.types";
import {
  clearAuthTokens,
  expireAuthSession,
  getAccessToken,
  getAuthSessionVersion,
  invalidatePendingTokenUpdates,
  setAuthTokens,
  subscribeToAuthExpiration,
  updateAuthTokensForSession,
} from "@/auth/tokenStore";

const initialTokens: AuthTokens = {
  accessToken: "access-old",
  expiresIn: 900,
  expiresAt: "2026-12-01T00:00:00Z",
};

const refreshedTokens: AuthTokens = {
  ...initialTokens,
  accessToken: "access-new",
};

describe("tokenStore", () => {
  beforeEach(() => {
    clearAuthTokens();
  });

  it("stores and retrieves the access token", () => {
    setAuthTokens(initialTokens);

    expect(getAccessToken()).toBe("access-old");
  });

  it("increments the session version when a new session is established", () => {
    const previousVersion = getAuthSessionVersion();

    setAuthTokens(initialTokens);

    expect(getAuthSessionVersion()).toBe(previousVersion + 1);
  });

  it("updates tokens when the session version matches", () => {
    setAuthTokens(initialTokens);

    const version = getAuthSessionVersion();

    const updated = updateAuthTokensForSession(
      refreshedTokens,
      version,
    );

    expect(updated).toBe(true);
    expect(getAccessToken()).toBe("access-new");
    expect(getAuthSessionVersion()).toBe(version);
  });

  it("rejects updates from an outdated session", () => {
    setAuthTokens(initialTokens);

    const previousVersion = getAuthSessionVersion();

    invalidatePendingTokenUpdates();

    const updated = updateAuthTokensForSession(
      refreshedTokens,
      previousVersion,
    );

    expect(updated).toBe(false);
    expect(getAccessToken()).toBe("access-old");
  });

  it("preserves the access token when pending updates are invalidated", () => {
    setAuthTokens(initialTokens);

    const previousVersion = getAuthSessionVersion();

    invalidatePendingTokenUpdates();

    expect(getAuthSessionVersion()).toBe(previousVersion + 1);
    expect(getAccessToken()).toBe("access-old");
  });

  it("clears tokens when the session expires", () => {
    setAuthTokens(initialTokens);

    expect(expireAuthSession()).toBe(true);
    expect(getAccessToken()).toBeNull();
  });

  it("does not expire a newer session using an outdated version", () => {
    setAuthTokens(initialTokens);

    const previousVersion = getAuthSessionVersion();

    setAuthTokens(refreshedTokens);

    expect(expireAuthSession(previousVersion)).toBe(false);
    expect(getAccessToken()).toBe("access-new");
  });

  it("notifies subscribers when the session expires", () => {
    setAuthTokens(initialTokens);

    const listener = vi.fn();
    const unsubscribe = subscribeToAuthExpiration(listener);

    expireAuthSession();

    expect(listener).toHaveBeenCalledOnce();

    unsubscribe();
  });

  it("stops notifying a subscriber after unsubscription", () => {
    setAuthTokens(initialTokens);

    const listener = vi.fn();
    const unsubscribe = subscribeToAuthExpiration(listener);

    unsubscribe();
    expireAuthSession();

    expect(listener).not.toHaveBeenCalled();
  });
});
