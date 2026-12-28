import { randomUUID } from "node:crypto";
import { KEYCLOAK_URL, REALM, WEB_CLIENT_SECRET, type Account } from "../env.ts";

// The pkka-web service account may manage users (realm-management: manage-users), the same right
// the backend uses to grant the alumn role, so no Keycloak admin password is needed here.
async function serviceAccountToken(): Promise<string> {
  const response = await fetch(`${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: "pkka-web",
      client_secret: WEB_CLIENT_SECRET,
      // Keycloak 26.8 admin API only takes tokens with this scope's audience.
      scope: "kc-admin-api",
    }),
  });
  if (!response.ok) {
    throw new Error(`Keycloak token: ${response.status} ${await response.text()}`);
  }
  const { access_token } = (await response.json()) as { access_token: string };
  return access_token;
}

export type FreshAccount = Account & {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
};

/**
 * A new Keycloak account with a verified email, for a test that changes the account for good:
 * an application, a rejection, a deleted account. It is a plain user until the test says
 * otherwise, as after a real registration.
 */
export async function createAccount(
  name: { firstName?: string; lastName?: string } = {},
): Promise<FreshAccount> {
  const id = randomUUID().slice(0, 8);
  const account = {
    username: `e2e-${id}`,
    password: `e2e-${id}-password`,
    firstName: name.firstName ?? "Test",
    lastName: name.lastName ?? `Konto ${id}`,
    email: `e2e-${id}@pkka.test`,
  };

  const response = await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}/users`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await serviceAccountToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      username: account.username,
      email: account.email,
      firstName: account.firstName,
      lastName: account.lastName,
      enabled: true,
      emailVerified: true,
      groups: ["/users"],
      credentials: [{ type: "password", value: account.password, temporary: false }],
    }),
  });
  if (response.status !== 201) {
    throw new Error(`Keycloak create user: ${response.status} ${await response.text()}`);
  }
  // Keycloak answers with the address of the new user, which ends in their id.
  return { ...account, id: response.headers.get("Location")!.split("/").pop()! };
}

/** Ends every session of the user, so the browser they signed in with asks for a password again. */
export async function endSessions(userId: string): Promise<void> {
  const response = await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}/users/${userId}/logout`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await serviceAccountToken()}` },
  });
  // A test that deletes its account leaves no user to sign out.
  if (!response.ok && response.status !== 404) {
    throw new Error(`Keycloak logout: ${response.status} ${await response.text()}`);
  }
}
