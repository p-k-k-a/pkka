"use client";

import {
  apiBaseUrl,
  backendLogoutUrl,
  discordLoginUrl,
  keycloakLoginUrl,
  registerUrl,
} from "@/lib/api-config";
import {
  markAuthNavigation,
  markDiscordVerification,
  takeDiscordVerification,
} from "@/lib/auth-navigation";
import { postToBackend } from "@/lib/backend-form";
import type { AuthContextType } from "@/types/auth";
import { ApiError, configureApi, getMeQueryKey, me } from "@pkka/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo } from "react";

export const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  configureApi({
    baseUrl: apiBaseUrl,
    sessionAuth: true,
    onUnauthenticated: async () => {
      queryClient.setQueryData(getMeQueryKey(), null);
    },
  });

  const {
    data: user,
    isPending,
    refetch,
  } = useQuery({
    queryKey: getMeQueryKey(),
    queryFn: async () => {
      try {
        return (await me()).data;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    retry: false,
    refetchOnWindowFocus: true,
  });

  const isLoading = isPending;
  const isAuthenticated = user != null;

  const refreshUser = useCallback(() => refetch(), [refetch]);

  const startAuthFlow = useCallback((destination: string) => {
    markAuthNavigation();
    window.location.assign(destination);
  }, []);

  const loginWithKeycloak = useCallback(() => startAuthFlow(keycloakLoginUrl()), [startAuthFlow]);

  const loginWithDiscord = useCallback(() => startAuthFlow(discordLoginUrl()), [startAuthFlow]);

  const register = useCallback(() => startAuthFlow(registerUrl()), [startAuthFlow]);

  // A POST with the CSRF token: the backend no longer signs out on a GET, which any page could fire.
  const logout = useCallback(() => {
    postToBackend(backendLogoutUrl());
  }, []);

  const reloginWithDiscord = useCallback(() => {
    markDiscordVerification();
    logout();
  }, [logout]);

  useEffect(() => {
    if (isLoading) return;
    if (takeDiscordVerification() && !isAuthenticated) loginWithDiscord();
  }, [isLoading, isAuthenticated, loginWithDiscord]);

  const value = useMemo(
    () => ({
      user: user ?? null,
      isLoading,
      isAuthenticated,
      refreshUser,
      loginWithKeycloak,
      loginWithDiscord,
      register,
      logout,
      reloginWithDiscord,
    }),
    [
      user,
      isLoading,
      isAuthenticated,
      refreshUser,
      loginWithKeycloak,
      loginWithDiscord,
      register,
      logout,
      reloginWithDiscord,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
