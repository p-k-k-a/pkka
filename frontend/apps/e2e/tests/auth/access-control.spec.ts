import { storageStatePath } from "../../env";
import { expect, test } from "../../fixtures/test";

test.describe("Dostęp według roli", { tag: "@smoke" }, () => {
  test("gość wchodzący do panelu wraca na stronę główną", async ({ page }) => {
    await page.goto("/dashboard/profile");

    await expect(page).toHaveURL("/");
  });

  test.describe("niezweryfikowany użytkownik", () => {
    test.use({ storageState: storageStatePath("user") });

    test("nie wchodzi do panelu administratora", async ({ page }) => {
      await page.goto("/dashboard/admin/events");

      await expect(page).toHaveURL("/dashboard");
    });

    test("nie ma w menu katalogu alumnów", async ({ page }) => {
      await page.goto("/dashboard");

      await expect(page.getByRole("link", { name: "Zweryfikuj się" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Alumni", exact: true })).toBeHidden();
    });
  });

  test.describe("alumn", () => {
    test.use({ storageState: storageStatePath("alumn") });

    test("nie wchodzi do panelu administratora", async ({ page }) => {
      await page.goto("/dashboard/admin/events");

      await expect(page).toHaveURL("/dashboard");
    });
  });
});
