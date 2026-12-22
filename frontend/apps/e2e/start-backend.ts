import { spawn } from "node:child_process";
import {
  BACKEND_PORT,
  DB_PORT,
  KEYCLOAK_URL,
  MOBILE_CLIENT_SECRET,
  REALM,
  SMTP_PORT,
  WEB_CLIENT_SECRET,
  WEB_URL,
} from "./env.ts";

const issuer = `${KEYCLOAK_URL}/realms/${REALM}`;

// Command-line arguments outrank every other Spring property source, backend/.env included, so a
// developer's local secrets (Discord bot, R2) never reach the end-to-end run.
const backendArgs = [
  `--server.port=${BACKEND_PORT}`,
  "--spring.profiles.active=dev",
  // The dev profile rewrites backend/openapi.json with the port it runs on; not from here.
  "--app.openapi.dump=false",
  `--spring.datasource.url=jdbc:postgresql://localhost:${DB_PORT}/pkka`,
  "--spring.datasource.username=pkka",
  "--spring.datasource.password=pkka",
  `--spring.security.oauth2.client.registration.keycloak-web.client-secret=${WEB_CLIENT_SECRET}`,
  `--spring.security.oauth2.client.registration.keycloak-mobile.client-secret=${MOBILE_CLIENT_SECRET}`,
  `--spring.security.oauth2.client.provider.keycloak.issuer-uri=${issuer}`,
  `--spring.security.oauth2.resourceserver.jwt.issuer-uri=${issuer}`,
  `--keycloak.server-url=${KEYCLOAK_URL}`,
  `--keycloak.client-secret=${WEB_CLIENT_SECRET}`,
  `--app.web.base-url=${WEB_URL}`,
  `--app.web.success-url=${WEB_URL}/dashboard/profile`,
  `--app.web.logout-redirect-url=${WEB_URL}/`,
  `--app.web.cors-allowed-origins=${WEB_URL}`,
  "--app.mail.host=localhost",
  `--app.mail.port=${SMTP_PORT}`,
  "--app.storage.endpoint=",
  "--app.storage.bucket=",
  "--app.storage.access-key-id=",
  "--app.storage.secret-access-key=",
  "--discord.bot-token=",
  "--discord.application-id=",
  "--discord.public-key=",
  "--logging.level.org.springframework.security=INFO",
  "--logging.level.org.springframework.web=INFO",
].join(" ");

spawn("./gradlew", ["bootRun", `--args=${backendArgs}`], {
  cwd: "../../../backend",
  stdio: "inherit",
  env: {
    ...process.env,
    // Not an argument, which `ps` would show. Set even when empty, or backend/.env would fill it in.
    EXPO_PUSH_ACCESS_TOKEN: process.env.EXPO_PUSH_ACCESS_TOKEN ?? "",
    // Feedback surveys open on this schedule once their event has ended: every five seconds
    // instead of every minute, so a test does not wait a minute for one.
    APP_NOTIFICATIONS_SURVEY_CRON: "*/5 * * * * *",
  },
}).on("exit", (code) => process.exit(code ?? 1));
