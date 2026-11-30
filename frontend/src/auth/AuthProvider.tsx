import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { AuthContext } from "@/auth/AuthContext";
import type {
  AuthUser,
  AuthState,
  LoginRequest,
} from "@/auth/auth.types";
import { authService } from "@/auth/services/authService";
import { subscribeToAuthExpiration } from "@/auth/tokenStore";

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    isAuthenticated: false,
    isLoading: true,
  });

  useEffect(() => {
    let active = true;

    const unsubscribe = subscribeToAuthExpiration(() => {
      if (active) {
        setAuthState({
          user: null,
          isAuthenticated: false,
          isLoading: false,
        });
      }
    });

    authService
      .restoreSession()
      .then((response) => {
        if (!active) return;

        setAuthState({
          user: response.user,
          isAuthenticated: true,
          isLoading: false,
        });
      })
      .catch(() => {
        if (!active) return;

        authService.clearSession();

        setAuthState({
          user: null,
          isAuthenticated: false,
          isLoading: false,
        });
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  async function login(credentials: LoginRequest): Promise<AuthUser> {
    setAuthState((previous) => ({
      ...previous,
      isLoading: true,
    }));

    try {
      const response = await authService.login(credentials);

      setAuthState({
        user: response.user,
        isAuthenticated: true,
        isLoading: false,
      });

      return response.user;
    } catch (error) {
      authService.clearSession();

      setAuthState({
        user: null,
        isAuthenticated: false,
        isLoading: false,
      });

      throw error;
    }
  }

  async function logout(): Promise<void> {
    setAuthState((previous) => ({
      ...previous,
      isLoading: true,
    }));

    try {
      await authService.logout();
    } finally {
      authService.clearSession();

      setAuthState({
        user: null,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  }

  return (
    <AuthContext.Provider
      value={{
        ...authState,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}