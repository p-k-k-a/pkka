import { test as base, type APIRequestContext } from "@playwright/test";
import { storageStatePath } from "../env";
import { AlumniDirectoryPage } from "../pages/alumni-directory-page";
import { LoginPage } from "../pages/login-page";
import { MaterialsLibraryPage } from "../pages/materials-library-page";
import { Api } from "./api";
import { signInThroughApi } from "./api-sign-in";
import { becomeAlumn } from "./data";
import { createAccount, type FreshAccount } from "./keycloak";

/** Another person, signed in with a session of their own. */
export type Person = { account: FreshAccount; api: Api };

type Fixtures = {
  /** The API as the account the page is signed in with, sharing the page's cookies. */
  api: Api;
  /** The API as the e2e admin, whoever the page is signed in as. */
  adminApi: Api;
  /** A brand-new account, already signed in on `page` (through the API, see api-sign-in.ts). */
  freshAccount: FreshAccount;
  /** A brand-new verified alumn, already signed in on `page`. */
  freshAlumn: FreshAccount;
  /**
   * Makes a new account with a session of its own, so `page` keeps its session: the other side of
   * a test, such as the alumn the directory should list. Optionally an alumn.
   */
  newPerson: (options?: {
    alumn?: boolean;
    firstName?: string;
    lastName?: string;
  }) => Promise<Person>;
  // Page objects, for the screens several tests go through.
  loginPage: LoginPage;
  alumniDirectory: AlumniDirectoryPage;
  materialsLibrary: MaterialsLibraryPage;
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
    await signInThroughApi(page.request, account);
    await use(account);
  },

  freshAlumn: async ({ page, api, adminApi }, use) => {
    const account = await createAccount();
    await signInThroughApi(page.request, account);
    await becomeAlumn(api, adminApi);
    await use(account);
  },

  newPerson: async ({ playwright, adminApi }, use) => {
    const sessions: APIRequestContext[] = [];
    await use(async ({ alumn = false, ...name } = {}) => {
      const account = await createAccount(name);
      // A session of their own, without a browser: the other person only acts through the API.
      // The empty state matters: a request context takes the test's storageState by default, and
      // signing in on top of the admin's Keycloak session would replace the admin's session.
      const request = await playwright.request.newContext({
        storageState: { cookies: [], origins: [] },
      });
      sessions.push(request);
      await signInThroughApi(request, account);
      const api = new Api(request);
      if (alumn) await becomeAlumn(api, adminApi);
      return { account, api };
    });
    await Promise.all(sessions.map((request) => request.dispose()));
  },

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  alumniDirectory: async ({ page }, use) => {
    await use(new AlumniDirectoryPage(page));
  },

  materialsLibrary: async ({ page }, use) => {
    await use(new MaterialsLibraryPage(page));
  },
});

export { expect } from "@playwright/test";
