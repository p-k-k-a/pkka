import { storageStatePath } from "../../env";
import { createMaterial } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test.describe("alumn", () => {
  test.use({ storageState: storageStatePath("alumn") });

  test("wyszukiwanie materiału po tytule", async ({ page, adminApi }) => {
    const material = await createMaterial(adminApi);
    await page.goto("/dashboard/materials");

    await page.getByRole("searchbox", { name: "Szukaj materiałów" }).fill(material.title);

    await expect(page.getByRole("heading", { name: material.title })).toBeVisible();
  });

  test("filtr typu ukrywa materiały innego typu", async ({ page, adminApi }) => {
    const material = await createMaterial(adminApi, { type: "PRESENTATION" });
    await page.goto("/dashboard/materials");
    await page.getByRole("searchbox", { name: "Szukaj materiałów" }).fill(material.title);
    // The search reaches the URL after a debounce; a tab clicked before that would drop it.
    await expect(page.getByText("Znaleziono: 1")).toBeVisible();

    await page.getByRole("tab", { name: "Nagranie" }).click();
    await expect(page.getByRole("tab", { name: "Nagranie" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByText("Brak materiałów spełniających kryteria.")).toBeVisible();

    // A click landing while the previous filter is still being written to the URL can be lost.
    await expect(async () => {
      await page.getByRole("tab", { name: "Prezentacja" }).click();
      await expect(page.getByRole("tab", { name: "Prezentacja" })).toHaveAttribute(
        "aria-selected",
        "true",
        { timeout: 1000 },
      );
    }).toPass();
    await expect(page.getByRole("heading", { name: material.title })).toBeVisible();
  });

  test("materiał tylko dla alumnów jest widoczny dla alumna", async ({ page, adminApi }) => {
    const material = await createMaterial(adminApi, { audience: "ALL_ALUMNI" });
    await page.goto("/dashboard/materials");

    await page.getByRole("searchbox", { name: "Szukaj materiałów" }).fill(material.title);

    await expect(page.getByRole("heading", { name: material.title })).toBeVisible();
  });
});

test.describe("niezweryfikowany użytkownik", () => {
  test.use({ storageState: storageStatePath("user") });

  test("nie widzi materiału tylko dla alumnów", async ({ page, adminApi }) => {
    const material = await createMaterial(adminApi, { audience: "ALL_ALUMNI" });
    await page.goto("/dashboard/materials");

    await page.getByRole("searchbox", { name: "Szukaj materiałów" }).fill(material.title);

    await expect(page.getByText("Brak materiałów spełniających kryteria.")).toBeVisible();
  });
});
