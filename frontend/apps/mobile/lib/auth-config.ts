export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8080";
export const KEYCLOAK_URL =
  process.env.EXPO_PUBLIC_KEYCLOAK_URL ??
  "http://localhost:8080/oauth2/authorization/keycloak-mobile";
export const ACCOUNT_CONSOLE_URL =
  process.env.EXPO_PUBLIC_KEYCLOAK_ACCOUNT_URL ?? "http://localhost:8081/realms/pkka/account";
/** The web app, for what the mobile app has no screen of its own for yet (surveys). */
export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? "http://localhost:3000";
export const DISCORD_URL = process.env.EXPO_PUBLIC_DISCORD_URL ?? "";
export const REDIRECT_URI = "pkka://";
