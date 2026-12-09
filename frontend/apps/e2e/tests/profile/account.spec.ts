import { expect, test } from "../../fixtures/test";

test("usunięcie konta wymaga wpisania własnego adresu e-mail", async ({ page, freshAccount }) => {
  await page.goto("/dashboard/account");
  await page.getByRole("button", { name: "Usuń konto" }).click();
  const dialog = page.getByRole("alertdialog");

  await dialog.getByLabel("Wpisz swój adres e-mail, aby potwierdzić").fill("ktos@inny.test");
  await expect(dialog.getByRole("button", { name: "Usuń konto na zawsze" })).toBeDisabled();

  await dialog.getByLabel("Wpisz swój adres e-mail, aby potwierdzić").fill(freshAccount.email);
  await expect(dialog.getByRole("button", { name: "Usuń konto na zawsze" })).toBeEnabled();
});

test("usunięte konto nie może się już zalogować", async ({ page, freshAccount }) => {
  await page.goto("/dashboard/account");
  await page.getByRole("button", { name: "Usuń konto" }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByLabel("Wpisz swój adres e-mail, aby potwierdzić").fill(freshAccount.email);

  await dialog.getByRole("button", { name: "Usuń konto na zawsze" }).click();

  await expect(page).toHaveURL("/");
  await page.goto("/login");
  await page.getByRole("main").getByRole("button", { name: "Zaloguj się", exact: true }).click();
  await page.locator("#username").fill(freshAccount.username);
  await page.locator("#password").fill(freshAccount.password);
  await page.locator("#kc-login").click();
  await expect(page.getByText("Invalid username or password.")).toBeVisible();
});
