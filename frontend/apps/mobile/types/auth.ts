export type User = {
  sub: string;
};

export type AuthContextType = {
  user: User | null;
  restoring: boolean;
  logout: () => Promise<void>;
  loginBrowser: (authorizationUrl: string) => Promise<void>;
  /** Links Discord to the account the user is signed in with, without signing out. */
  linkDiscord: () => Promise<void>;
};
