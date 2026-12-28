import { defineConfig, devices } from "@playwright/test";
import { BACKEND_URL, KEYCLOAK_URL, REALM, WEB_PORT, WEB_URL } from "./env";

const CI = Boolean(process.env.CI);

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
      command: "pnpm backend",
      // A public endpoint: anything that needs a session redirects to the web app's login page,
      // which Playwright would follow to a web server that is not up yet.
      url: `${BACKEND_URL}/api/public/events`,
      timeout: 240_000,
      reuseExistingServer: !CI,
      stdout: "ignore",
      stderr: "pipe",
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
        NEXT_PUBLIC_KEYCLOAK_ACCOUNT_URL: `${KEYCLOAK_URL}/realms/${REALM}/account`,
      },
    },
  ],
});
