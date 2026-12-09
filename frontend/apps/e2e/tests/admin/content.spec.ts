import { storageStatePath } from "../../env";
import { createMaterial, createPost, uniqueId } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test.use({ storageState: storageStatePath("admin") });

test("dodanie materiału z linkiem", async ({ page }) => {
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

test("usunięcie materiału", async ({ page, adminApi }) => {
  const material = await createMaterial(adminApi);
  await page.goto("/dashboard/admin/materials");
  await page.getByRole("searchbox", { name: "Szukaj materiałów" }).fill(material.title);
  // The list has no card roles: the material's own "Usuń" is the one next to its heading.
  const item = page
    .getByRole("heading", { name: material.title })
    .locator("xpath=ancestor::*[.//button[normalize-space()='Usuń']][1]");

  await item.getByRole("button", { name: "Usuń" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń materiał" }).click();

  await expect(page.getByRole("heading", { name: material.title })).toBeHidden();
});

test("publikacja wpisu", async ({ page }) => {
  const title = `E2E wpis ${uniqueId()}`;
  await page.goto("/dashboard/posts/new");

  await page.getByRole("textbox", { name: "Tytuł" }).fill(title);
  // The editor is a contenteditable, so type into it rather than fill it.
  await page.getByLabel("Treść wpisu").click();
  await page.keyboard.type("Treść wpisu z testu end-to-end.");
  await page.getByRole("button", { name: "Opublikuj wpis" }).click();

  await expect(page.getByRole("heading", { name: title })).toBeVisible();
});

test("usunięcie wpisu", async ({ page, adminApi }) => {
  const post = await createPost(adminApi);
  await page.goto("/dashboard/posts");
  const card = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole("heading", { name: post.title }) });

  await card.getByRole("button", { name: "Usuń" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń wpis" }).click();

  await expect(page.getByRole("heading", { name: post.title })).toBeHidden();
});
