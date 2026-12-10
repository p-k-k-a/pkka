import { ACCOUNTS } from "../../env";
import { signIn } from "../../pages/login-page";
import { expect, test } from "../../fixtures/test";

test.describe("Wylogowanie", { tag: "@smoke" }, () => {
  test("wylogowanie kończy sesję", async ({ page }) => {
    // Signs in on its own: signing out ends the session that a shared storage state would hold.
    await signIn(page, ACCOUNTS.alumn);

    await page.getByRole("button", { name: /Wyloguj/ }).click();

    await expect(page).toHaveURL("/");
    await page.goto("/dashboard/profile");
    await expect(page).toHaveURL("/");
  });
});
