import { ACCOUNTS } from "../../env";
import { signIn } from "../../pages/login-page";
import { expect, test } from "../../fixtures/test";

test.describe("Logowanie", { tag: "@smoke" }, () => {
  test("administrator trafia na listę wniosków", async ({ page }) => {
    await signIn(page, ACCOUNTS.admin);

    await expect(page).toHaveURL("/admin/applications");
  });

  test("alumn trafia na swój profil", async ({ page }) => {
    await signIn(page, ACCOUNTS.alumn);

    await expect(page).toHaveURL("/profile");
  });

  test("niezweryfikowany użytkownik trafia na weryfikację", async ({ page }) => {
    await signIn(page, ACCOUNTS.user);

    await expect(page).toHaveURL("/verification");
  });

  test("złe hasło zostawia na formularzu Keycloaka", async ({ loginPage }) => {
    await loginPage.submitCredentials({ ...ACCOUNTS.user, password: "zle-haslo" });

    await expect(loginPage.invalidCredentials).toBeVisible();
  });
});
