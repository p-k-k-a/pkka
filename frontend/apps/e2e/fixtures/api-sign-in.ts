import { expect, type APIRequestContext } from "@playwright/test";
import { BACKEND_URL, WEB_URL, type Account } from "../env.ts";

/**
 * Signs in with HTTP requests alone: the same OAuth round trip as the browser makes, without
 * rendering a page. The Playwright docs suggest this for tests that need an account but do not
 * test signing in, as it is several times faster; the sign-in through the UI has its own tests.
 *
 * Pass `page.request` to sign the page in too: it shares the page's cookies. The context must not
 * be signed in already: Keycloak would skip the form and sign the previous account in again.
 */
export async function signInThroughApi(request: APIRequestContext, account: Account) {
  // Keycloak sends us back to the backend, which starts the session and sends us to the web app.
  const signedIn = await submitLoginForm(request, "keycloak-web", account);
  expect(signedIn.url(), `${account.username} signed in`).toMatch(
    new RegExp(`^${WEB_URL}/(profile|verification|admin/applications)$`),
  );
}

/**
 * Signs in the way the mobile app does and returns the deep link the backend ends that sign-in
 * with. It carries the tokens in its fragment, and the app takes it as its own sign-in's result.
 */
export async function signInLinkForMobile(
  request: APIRequestContext,
  account: Account,
): Promise<string> {
  // The link's scheme is the app's, so the redirects are followed by hand up to it.
  let response = await submitLoginForm(request, "keycloak-mobile", account, { maxRedirects: 0 });
  let location = response.headers()["location"];
  while (location?.startsWith("http")) {
    response = await request.get(location, { maxRedirects: 0 });
    location = response.headers()["location"];
  }
  expect(location, `${account.username} signed in`).toContain("#at=");
  return location;
}

async function submitLoginForm(
  request: APIRequestContext,
  client: "keycloak-web" | "keycloak-mobile",
  account: Account,
  options: { maxRedirects?: number } = {},
) {
  // The backend sends us to Keycloak, whose login page holds the form to post the password to.
  const loginPage = await request.get(`${BACKEND_URL}/oauth2/authorization/${client}`);
  const html = await loginPage.text();
  const action = /<form[^>]*\bid="kc-form-login"[^>]*\baction="([^"]+)"/.exec(html)?.[1];
  expect(action, "the Keycloak login form").toBeDefined();

  return request.post(action!.replaceAll("&amp;", "&"), {
    form: { username: account.username, password: account.password },
    ...options,
  });
}
