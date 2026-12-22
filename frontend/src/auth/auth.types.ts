export const ROLE_CODES = {
  ZONE_LEADER: "ZONE_LEADER",
  PASTOR: "PASTOR",
  ADMINISTRATOR: "ADMINISTRATOR",
} as const;

export type KnownRoleCode = (typeof ROLE_CODES)[keyof typeof ROLE_CODES];

export interface AuthUser {
  id: string;
  email: string;
  roles: string[];
}

export interface LoginRequest {
  email: string;
  password: string;
  turnstile_token?: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  token_type: "bearer";
  expires_in: number;
  expires_at: string;
  session_id: string;
  user: AuthUser;
}

export interface LogoutResponse {
  detail: string;
}

export interface AuthTokens {
  accessToken: string;
  sessionId?: string;
  expiresIn: number;
  expiresAt: string;
}

export interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}
