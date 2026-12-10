import { expect, test } from "../../fixtures/test";

// A new account in each test: these tests delete it.
test.describe("Usuwanie konta", () => {
  test("usunięcie wymaga wpisania własnego adresu e-mail", async ({ page, freshAccount }) => {
    await page.goto("/dashboard/account");
    await page.getByRole("button", { name: "Usuń konto" }).click();
    const dialog = page.getByRole("alertdialog");
    const email = dialog.getByLabel("Wpisz swój adres e-mail, aby potwierdzić");
    const confirm = dialog.getByRole("button", { name: "Usuń konto na zawsze" });

    await email.fill("ktos@inny.test");
    await expect(confirm).toBeDisabled();

    await email.fill(freshAccount.email);
    await expect(confirm).toBeEnabled();
  });

  test("usunięte konto nie może się już zalogować", async ({ page, freshAccount, loginPage }) => {
    await page.goto("/dashboard/account");
    await page.getByRole("button", { name: "Usuń konto" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByLabel("Wpisz swój adres e-mail, aby potwierdzić").fill(freshAccount.email);

    await dialog.getByRole("button", { name: "Usuń konto na zawsze" }).click();

    await expect(page).toHaveURL("/");
    await loginPage.submitCredentials(freshAccount);
    await expect(loginPage.invalidCredentials).toBeVisible();
  });
});
