import { createContext } from "react";
import type { AuthState, AuthUser, LoginRequest } from "@/auth/auth.types";

export interface AuthContextValue extends AuthState {
  login: (credentials: LoginRequest) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
);
