import { ACCOUNTS } from "../../env";
import { signIn } from "../../fixtures/login";
import { expect, test } from "../../fixtures/test";

test("admin po zalogowaniu trafia na listę wniosków", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);

  await expect(page).toHaveURL("/dashboard/applications");
});

test("alumn po zalogowaniu trafia na swój profil", async ({ page }) => {
  await signIn(page, ACCOUNTS.alumn);

  await expect(page).toHaveURL("/dashboard/profile");
});

test("niezweryfikowany użytkownik po zalogowaniu trafia na weryfikację", async ({ page }) => {
  await signIn(page, ACCOUNTS.user);

  await expect(page).toHaveURL("/dashboard/verification");
});

test("wylogowanie kończy sesję", async ({ page }) => {
  await signIn(page, ACCOUNTS.alumn);

  await page.getByRole("button", { name: /Wyloguj/ }).click();

  await expect(page).toHaveURL("/");
  await page.goto("/dashboard/profile");
  await expect(page).toHaveURL("/");
});
