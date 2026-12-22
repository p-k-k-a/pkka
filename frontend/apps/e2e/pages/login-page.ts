import { expect, type Locator, type Page } from "@playwright/test";
import { KEYCLOAK_URL, WEB_URL, type Account } from "../env";

/**
 * The way in: the button on /login, then the Keycloak form. The form's fields are found by their
 * ids, which a translated login theme keeps while it changes every label.
 */
export class LoginPage {
  readonly signInButton: Locator;
  readonly username: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  /** Keycloak's message after a failed attempt. */
  readonly invalidCredentials: Locator;

  constructor(private readonly page: Page) {
    // The header has a "Zaloguj się" link too; the button is the one in the page.
    this.signInButton = page
      .getByRole("main")
      .getByRole("button", { name: "Zaloguj się", exact: true });
    this.username = page.locator("#username");
    this.password = page.locator("#password");
    this.submit = page.locator("#kc-login");
    this.invalidCredentials = page.getByText("Invalid username or password.");
  }

  /** Goes through the form; where it lands is for the caller to check. */
  async submitCredentials(account: Account) {
    await this.page.goto("/login");
    await this.signInButton.click();
    await this.page.waitForURL(`${KEYCLOAK_URL}/**`);
    await this.username.fill(account.username);
    await this.password.fill(account.password);
    await this.submit.click();
  }
}

/** Signs in and waits until the dashboard shows a session: the sign-out button. */
export async function signIn(page: Page, account: Account) {
  await new LoginPage(page).submitCredentials(account);
  await page.waitForURL(`${WEB_URL}/dashboard/**`);
  await expect(page.getByRole("button", { name: /Wyloguj/ })).toBeVisible();
}
