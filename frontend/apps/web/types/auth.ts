import type { MeResponse } from "@pkka/api";

export type User = MeResponse;

export type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  refreshUser: () => Promise<unknown>;
  loginWithKeycloak: () => void;
  loginWithDiscord: () => void;
  /** Links Discord to the account the user is signed in with, without signing out. */
  linkDiscord: () => void;
  register: () => void;
  logout: () => void;
};
