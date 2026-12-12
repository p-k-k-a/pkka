import { defineConfig, devices } from "@playwright/test";
import {
  BACKEND_PORT,
  BACKEND_URL,
  DB_PORT,
  KEYCLOAK_URL,
  REALM,
  SMTP_PORT,
  WEB_CLIENT_SECRET,
  WEB_PORT,
  WEB_URL,
} from "./env";

const CI = Boolean(process.env.CI);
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
  "--app.notifications.access-token=",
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

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  // On CI the github reporter also marks each failure on the line of the test in the PR's diff.
  reporter: CI
    ? [["list"], ["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "on-failure" }]],
  use: {
    baseURL: WEB_URL,
    locale: "pl-PL",
    timezoneId: "Europe/Warsaw",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /.*\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
  ],
  webServer: [
    {
      name: "backend",
      command: `./gradlew bootRun --args='${backendArgs}'`,
      cwd: "../../../backend",
      // A public endpoint: anything that needs a session redirects to the web app's login page,
      // which Playwright would follow to a web server that is not up yet.
      url: `${BACKEND_URL}/api/public/events`,
      timeout: 240_000,
      reuseExistingServer: !CI,
      stdout: "ignore",
      stderr: "pipe",
      env: {
        // Feedback surveys open on this schedule once their event has ended: every five seconds
        // instead of every minute, so a test does not wait a minute for one.
        APP_NOTIFICATIONS_SURVEY_CRON: "*/5 * * * * *",
      },
    },
    {
      name: "web",
      command: `pnpm build && pnpm start --port ${WEB_PORT}`,
      cwd: "../web",
      url: WEB_URL,
      timeout: 240_000,
      reuseExistingServer: !CI,
      env: {
        NEXT_PUBLIC_API_URL: BACKEND_URL,
        NEXT_PUBLIC_KEYCLOAK_ACCOUNT_URL: `${issuer}/account`,
      },
    },
  ],
});
