export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8080";
export const KEYCLOAK_URL =
  process.env.EXPO_PUBLIC_KEYCLOAK_URL ??
  "http://localhost:8080/oauth2/authorization/keycloak-mobile";
export const ACCOUNT_CONSOLE_URL =
  process.env.EXPO_PUBLIC_KEYCLOAK_ACCOUNT_URL ?? "http://localhost:8081/realms/pkka/account";
// "Zarejestruj się": straight to Keycloak's registration form (the backend turns it into prompt=create).
export const REGISTER_URL = `${KEYCLOAK_URL}${KEYCLOAK_URL.includes("?") ? "&" : "?"}register=true`;
export const DISCORD_URL = process.env.EXPO_PUBLIC_DISCORD_URL ?? "";
export const REDIRECT_URI = "pkka://";
