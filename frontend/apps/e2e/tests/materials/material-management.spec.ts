import { storageStatePath } from "../../env";
import { createMaterial, uniqueId } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test.describe("Zarządzanie materiałami", () => {
  test.use({ storageState: storageStatePath("admin") });

  test("administrator dodaje materiał z linkiem", async ({ page }) => {
    const title = `E2E materiał ${uniqueId()}`;
    await page.goto("/dashboard/admin/materials/new");

    await page.getByRole("textbox", { name: "Tytuł" }).fill(title);
    await page
      .getByRole("textbox", { name: "Adres materiału" })
      .fill("https://www.youtube.com/watch?v=jNQXAC9IVRw");
    await page.getByRole("button", { name: "Dodaj materiał" }).click();

    await expect(page).toHaveURL("/dashboard/admin/materials");
    await page.getByRole("searchbox", { name: "Szukaj materiałów" }).fill(title);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  });

  test("administrator usuwa materiał", async ({ page, adminApi }) => {
    const material = await createMaterial(adminApi);
    await page.goto("/dashboard/admin/materials");
    await page.getByRole("searchbox", { name: "Szukaj materiałów" }).fill(material.title);
    // Waiting for the search to leave only this material makes its "Usuń" the only one.
    await expect(page.getByText("Wyświetlono 1 materiał.")).toBeVisible();

    await page.getByRole("button", { name: "Usuń" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Usuń materiał" }).click();

    await expect(page.getByRole("heading", { name: material.title })).toBeHidden();
  });
});
