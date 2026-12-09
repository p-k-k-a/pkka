import { expect, type Page } from "@playwright/test";
import { KEYCLOAK_URL, WEB_URL, type Account } from "../env";

/**
 * Signs in the way a person does: the SSO button on /login, the Keycloak form, back to the
 * dashboard. The Keycloak form is found by its field ids, which a Polish login theme keeps while
 * changing every label.
 */
export async function signIn(page: Page, account: Account): Promise<void> {
  await page.goto("/login");
  // The header has a "Zaloguj się" link too; the button is the one in the page.
  await page.getByRole("main").getByRole("button", { name: "Zaloguj się", exact: true }).click();

  await page.waitForURL(`${KEYCLOAK_URL}/**`);
  await page.locator("#username").fill(account.username);
  await page.locator("#password").fill(account.password);
  await page.locator("#kc-login").click();

  await page.waitForURL(`${WEB_URL}/dashboard/**`);
  await expect(page.getByRole("button", { name: /Wyloguj/ })).toBeVisible();
}
