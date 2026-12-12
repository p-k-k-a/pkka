import { test as setup } from "@playwright/test";
import { ACCOUNTS, storageStatePath, type Role } from "../env";
import { signIn } from "../pages/login-page";

// Signs each fixed account in once and keeps its session. Tests then start signed in through
// `test.use({ storageState: storageStatePath(role) })` instead of going through Keycloak each time.
for (const role of Object.keys(ACCOUNTS) as Role[]) {
  setup(`zalogowanie konta ${role}`, async ({ page }) => {
    await signIn(page, ACCOUNTS[role]);
    await page.context().storageState({ path: storageStatePath(role) });
  });
}
