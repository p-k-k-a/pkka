import { test as base, type Browser } from "@playwright/test";
import { storageStatePath } from "../env";
import { Api } from "./api";
import { becomeAlumn } from "./data";
import { createAccount, type FreshAccount } from "./keycloak";
import { signIn } from "./login";

/** Another person, signed in in a browser context of their own. */
export type Person = { account: FreshAccount; api: Api };

type Fixtures = {
  /** The API as the account the page is signed in with, sharing the page's cookies. */
  api: Api;
  /** The API as the e2e admin, whoever the page is signed in as. */
  adminApi: Api;
  /** A brand-new account, already signed in on `page`. */
  freshAccount: FreshAccount;
  /** A brand-new verified alumn, already signed in on `page`. */
  freshAlumn: FreshAccount;
  /**
   * Makes a new account in a browser context of its own, so `page` keeps its own session: the
   * other side of a test, such as the alumn the directory should list. Optionally an alumn.
   */
  newPerson: (options?: {
    alumn?: boolean;
    firstName?: string;
    lastName?: string;
  }) => Promise<Person>;
};

async function signedInContext(browser: Browser, account: FreshAccount) {
  const context = await browser.newContext({ storageState: undefined });
  const page = await context.newPage();
  await signIn(page, account);
  return { context, api: new Api(page.request) };
}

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

  freshAlumn: async ({ page, api, adminApi }, use) => {
    const account = await createAccount();
    await signIn(page, account);
    await becomeAlumn(api, adminApi);
    await use(account);
  },

  newPerson: async ({ browser, adminApi }, use) => {
    const contexts: { close: () => Promise<void> }[] = [];
    await use(async ({ alumn = false, ...name } = {}) => {
      const account = await createAccount(name);
      const { context, api } = await signedInContext(browser, account);
      contexts.push(context);
      if (alumn) await becomeAlumn(api, adminApi);
      return { account, api };
    });
    await Promise.all(contexts.map((context) => context.close()));
  },
});

export { expect } from "@playwright/test";
