import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { AuthContext } from "@/auth/AuthContext";
import type { AuthUser, AuthState, LoginRequest } from "@/auth/auth.types";
import { authService } from "@/auth/services/authService";
import { subscribeToAuthExpiration } from "@/auth/tokenStore";

interface AuthProviderProps {
  children: ReactNode;
}

const signedOut: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: false,
};

export function AuthProvider({ children }: AuthProviderProps) {
  const [authState, setAuthState] = useState<AuthState>({
    ...signedOut,
    isLoading: true,
  });
  const operation = useRef(0);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    const current = ++operation.current;
    let active = true;
    const isCurrent = () => active && operation.current === current;

    const unsubscribe = subscribeToAuthExpiration(() => {
      if (active) {
        operation.current += 1;
        setAuthState(signedOut);
      }
    });

    authService
      .restoreSession()
      .then((response) => {
        if (!isCurrent()) return;
        setAuthState({
          user: response.user,
          isAuthenticated: true,
          isLoading: false,
        });
      })
      .catch(() => {
        if (!isCurrent()) return;
        authService.clearSession();
        setAuthState(signedOut);
      });

    return () => {
      active = false;
      mounted.current = false;
      operation.current += 1;
      unsubscribe();
    };
  }, []);

  async function login(credentials: LoginRequest): Promise<AuthUser> {
    const current = ++operation.current;
    const isCurrent = () => mounted.current && operation.current === current;
    setAuthState({ ...signedOut, isLoading: true });

    try {
      const response = await authService.login(credentials);
      if (!isCurrent()) {
        throw new Error("The authentication session has changed.");
      }
      setAuthState({
        user: response.user,
        isAuthenticated: true,
        isLoading: false,
      });
      return response.user;
    } catch (error) {
      if (isCurrent()) {
        authService.clearSession();
        setAuthState(signedOut);
      }
      throw error;
    }
  }

  async function logout(): Promise<void> {
    const current = ++operation.current;
    setAuthState({ ...signedOut, isLoading: true });
    try {
      await authService.logout();
    } finally {
      if (mounted.current && operation.current === current) {
        setAuthState(signedOut);
      }
    }
  }

  return (
    <AuthContext.Provider value={{ ...authState, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
