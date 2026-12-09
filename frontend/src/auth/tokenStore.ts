import type { AuthTokens } from "@/auth/auth.types";

let authTokens: AuthTokens | null = null;
let sessionVersion = 0;
let tokenUpdatesInvalidated = false;

type AuthExpirationListener = () => void;

const expirationListeners = new Set<AuthExpirationListener>();

export function getAuthSessionVersion(): number {
  return sessionVersion;
}

export function setAuthTokens(tokens: AuthTokens): void {
  sessionVersion += 1;
  tokenUpdatesInvalidated = false;
  authTokens = tokens;
}

export function updateAuthTokensForSession(
  tokens: AuthTokens,
  expectedVersion: number,
): boolean {
  if (tokenUpdatesInvalidated || sessionVersion !== expectedVersion) {
    return false;
  }

  authTokens = tokens;
  return true;
}

export function invalidatePendingTokenUpdates(): void {
  sessionVersion += 1;
  tokenUpdatesInvalidated = true;
}

export function getAuthSessionId(): string | undefined {
  return authTokens?.sessionId;
}

export function getAccessToken(): string | null {
  return authTokens?.accessToken ?? null;
}

export function clearAuthTokens(): void {
  sessionVersion += 1;
  tokenUpdatesInvalidated = false;
  authTokens = null;
}

export function subscribeToAuthExpiration(
  listener: AuthExpirationListener,
): () => void {
  expirationListeners.add(listener);

  return () => {
    expirationListeners.delete(listener);
  };
}

export function expireAuthSession(expectedVersion?: number): boolean {
  if (expectedVersion !== undefined && sessionVersion !== expectedVersion) {
    return false;
  }

  clearAuthTokens();

  expirationListeners.forEach((listener) => {
    listener();
  });

  return true;
}
