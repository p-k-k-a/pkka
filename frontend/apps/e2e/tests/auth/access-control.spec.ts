import { storageStatePath } from "../../env";
import { expect, test } from "../../fixtures/test";

test.describe("Dostęp według roli", { tag: "@smoke" }, () => {
  test("gość wchodzący do panelu wraca na stronę główną", async ({ page }) => {
    await page.goto("/profile");

    await expect(page).toHaveURL("/");
  });

  test("gość widzi wydarzenia bez menu panelu", async ({ page }) => {
    await page.goto("/events");

    await expect(page.getByRole("heading", { level: 1, name: "Wydarzenia" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Zaloguj się" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Materiały" })).toBeHidden();
  });

  test("gość widzi menu strony, zanim backend odpowie, czy jest zalogowany", async ({ page }) => {
    await page.route("**/api/me", () => {});

    await page.goto("/events");

    await expect(page.getByRole("link", { name: "Zaloguj się" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ochrona danych osobowych" })).toBeVisible();
  });

  test.describe("niezweryfikowany użytkownik", () => {
    test.use({ storageState: storageStatePath("user") });

    test("nie wchodzi do panelu administratora", async ({ page }) => {
      await page.goto("/admin/events");

      await expect(page).toHaveURL("/");
    });

    test("nie ma w menu katalogu alumnów", async ({ page }) => {
      await page.goto("/");

      await expect(page.getByRole("link", { name: "Zweryfikuj się" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Alumni", exact: true })).toBeHidden();
    });
  });

  test.describe("alumn", () => {
    test.use({ storageState: storageStatePath("alumn") });

    test("widzi wydarzenia w panelu pod tym samym adresem co gość", async ({ page }) => {
      await page.goto("/events");

      await expect(page.getByRole("heading", { level: 1, name: "Wydarzenia" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Materiały" })).toBeVisible();
      await expect(page).toHaveURL("/events");
    });

    test("po odświeżeniu strony nie widzi menu gościa", async ({ page }) => {
      await page.goto("/events");
      await expect(page.getByRole("link", { name: "Materiały" })).toBeVisible();
      await page.route("**/api/me", () => {});

      await page.reload();

      await expect(page.getByRole("link", { name: "Zaloguj się" })).toBeHidden();
    });

    test("stare linki z /dashboard prowadzą pod nowe adresy", async ({ page }) => {
      await page.goto("/dashboard");

      await expect(page).toHaveURL("/");

      await page.goto("/dashboard/surveys?ref=email");

      await expect(page).toHaveURL("/surveys?ref=email");
    });

    test("nie wchodzi do panelu administratora", async ({ page }) => {
      await page.goto("/admin/events");

      await expect(page).toHaveURL("/");
    });
  });
});
