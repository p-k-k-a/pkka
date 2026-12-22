import { storageStatePath } from "../../env";
import { createPost, uniqueId } from "../../fixtures/data";
import { card } from "../../pages/card";
import { expect, test } from "../../fixtures/test";

test.describe("Zarządzanie ogłoszeniami", () => {
  test.use({ storageState: storageStatePath("admin") });

  test("administrator publikuje wpis", async ({ page }) => {
    const title = `E2E wpis ${uniqueId()}`;
    await page.goto("/dashboard/admin/posts/new");

    await page.getByRole("textbox", { name: "Tytuł" }).fill(title);
    // The editor is a contenteditable, which takes typed keys rather than fill().
    await page.getByLabel("Treść wpisu").click();
    await page.keyboard.type("Treść wpisu z testu end-to-end.");
    await page.getByRole("button", { name: "Opublikuj wpis" }).click();

    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  });

  test("administrator usuwa wpis", async ({ page, adminApi }) => {
    const post = await createPost(adminApi);
    // The admin list shows the newest first, so the post just made is on the first page.
    await page.goto("/dashboard/admin/posts");

    await card(page, post.title).getByRole("button", { name: "Usuń" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Usuń wpis" }).click();

    await expect(page.getByRole("heading", { name: post.title })).toBeHidden();
  });
});
