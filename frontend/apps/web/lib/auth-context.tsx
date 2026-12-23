"use client";

import {
  apiBaseUrl,
  backendLogoutUrl,
  discordLinkUrl,
  discordLoginUrl,
  keycloakLoginUrl,
  registerUrl,
} from "@/lib/api-config";
import { markAuthNavigation } from "@/lib/auth-navigation";
import { postToBackend } from "@/lib/backend-form";
import { saveSessionHint } from "@/lib/session-hint";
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

  useEffect(() => {
    if (!isLoading) saveSessionHint(isAuthenticated);
  }, [isAuthenticated, isLoading]);

  const refreshUser = useCallback(() => refetch(), [refetch]);

  // Keycloak's pages follow the scheme shown here, not the browser's own setting (the login theme reads it).
  const startAuthFlow = useCallback((destination: string) => {
    markAuthNavigation();
    saveSessionHint(true);
    const url = new URL(destination);
    url.searchParams.set(
      "theme",
      document.documentElement.classList.contains("dark") ? "dark" : "light",
    );
    window.location.assign(url.toString());
  }, []);

  const loginWithKeycloak = useCallback(() => startAuthFlow(keycloakLoginUrl()), [startAuthFlow]);

  const loginWithDiscord = useCallback(() => startAuthFlow(discordLoginUrl()), [startAuthFlow]);

  const linkDiscord = useCallback(() => startAuthFlow(discordLinkUrl()), [startAuthFlow]);

  const register = useCallback(() => startAuthFlow(registerUrl()), [startAuthFlow]);

  // A POST with the CSRF token: the backend no longer signs out on a GET, which any page could fire.
  const logout = useCallback(() => {
    postToBackend(backendLogoutUrl());
  }, []);

  const value = useMemo(
    () => ({
      user: user ?? null,
      isLoading,
      isAuthenticated,
      refreshUser,
      loginWithKeycloak,
      loginWithDiscord,
      linkDiscord,
      register,
      logout,
    }),
    [
      user,
      isLoading,
      isAuthenticated,
      refreshUser,
      loginWithKeycloak,
      loginWithDiscord,
      linkDiscord,
      register,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
