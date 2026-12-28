// Everything the end-to-end stack listens on. The ports sit in the 1xxxx range so the stack runs
// beside the usual dev setup (3000, 8080, 8081, 5433) without either stopping the other.
export const WEB_PORT = 13000;
export const BACKEND_PORT = 18080;
export const KEYCLOAK_PORT = 18081;
export const DB_PORT = 15433;
export const SMTP_PORT = 11025;

export const WEB_URL = `http://localhost:${WEB_PORT}`;
export const BACKEND_URL = `http://localhost:${BACKEND_PORT}`;
export const KEYCLOAK_URL = `http://localhost:${KEYCLOAK_PORT}`;
export const REALM = "pkka";

// Must match the clients in keycloak/realm-e2e.json. Test values: that realm exists only in the
// end-to-end stack.
export const WEB_CLIENT_SECRET = "e2e-web-client-secret";
export const MOBILE_CLIENT_SECRET = "e2e-mobile-client-secret";

export type Account = { username: string; password: string };

// The accounts keycloak/realm-e2e.json creates. Tests that change an account for good (an
// application, a deleted account) make a fresh one instead, see fixtures/keycloak.ts.
export const ACCOUNTS = {
  admin: { username: "e2e-admin", password: "e2e-admin-password" },
  alumn: { username: "e2e-alumn", password: "e2e-alumn-password" },
  user: { username: "e2e-user", password: "e2e-user-password" },
} satisfies Record<string, Account>;

export type Role = keyof typeof ACCOUNTS;

// Where tests/auth.setup.ts keeps each role's session, as the Playwright docs suggest. Gitignored:
// the cookies would let anyone act as that account.
export const storageStatePath = (role: Role) => `playwright/.auth/${role}.json`;
