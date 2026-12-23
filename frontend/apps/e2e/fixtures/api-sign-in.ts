import { expect, type APIRequestContext } from "@playwright/test";
import { BACKEND_URL, WEB_URL, type Account } from "../env";

/**
 * Signs in with HTTP requests alone: the same OAuth round trip as the browser makes, without
 * rendering a page. The Playwright docs suggest this for tests that need an account but do not
 * test signing in, as it is several times faster; the sign-in through the UI has its own tests.
 *
 * Pass `page.request` to sign the page in too: it shares the page's cookies. The context must not
 * be signed in already: Keycloak would skip the form and sign the previous account in again.
 */
export async function signInThroughApi(request: APIRequestContext, account: Account) {
  // The backend sends us to Keycloak, whose login page holds the form to post the password to.
  const loginPage = await request.get(`${BACKEND_URL}/oauth2/authorization/keycloak-web`);
  const html = await loginPage.text();
  const action = /<form[^>]*\bid="kc-form-login"[^>]*\baction="([^"]+)"/.exec(html)?.[1];
  expect(action, "the Keycloak login form").toBeDefined();

  // Keycloak sends us back to the backend, which starts the session and sends us to the web app.
  const signedIn = await request.post(action!.replaceAll("&amp;", "&"), {
    form: { username: account.username, password: account.password },
  });
  expect(signedIn.url(), `${account.username} signed in`).toMatch(
    new RegExp(`^${WEB_URL}/(profile|verification|admin/applications)$`),
  );
}
