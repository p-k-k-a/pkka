import { test as base } from "@playwright/test";
import { storageStatePath } from "../env";
import { Api } from "./api";
import { createAccount, type FreshAccount } from "./keycloak";
import { signIn } from "./login";

type Fixtures = {
  /** The API as the account the page is signed in with, sharing the page's cookies. */
  api: Api;
  /** The API as the e2e admin, whoever the page is signed in as. */
  adminApi: Api;
  /** A brand-new account, already signed in on `page`. */
  freshAccount: FreshAccount;
};

export const test = base.extend<Fixtures>({
  api: async ({ page }, use) => {
    await use(new Api(page.request));
  },

  adminApi: async ({ playwright }, use) => {
    const request = await playwright.request.newContext({
      storageState: storageStatePath("admin"),
    });
    await use(new Api(request));
    await request.dispose();
  },

  freshAccount: async ({ page }, use) => {
    const account = await createAccount();
    await signIn(page, account);
    await use(account);
  },
});

export { expect } from "@playwright/test";
