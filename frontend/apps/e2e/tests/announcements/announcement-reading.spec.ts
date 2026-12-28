import { storageStatePath } from "../../env";
import { createPost } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test.describe("Czytanie ogłoszeń", () => {
  test("gość czyta publiczne ogłoszenie", async ({ page, adminApi }) => {
    const post = await createPost(adminApi, { audience: "PUBLIC" });

    await page.goto(`/announcements/${post.slug}`);

    await expect(page.getByRole("heading", { level: 1, name: post.title })).toBeVisible();
    await expect(page.getByText("Ogłoszenie utworzone przez test end-to-end.")).toBeVisible();
  });

  test("gość nie widzi ogłoszenia tylko dla alumnów", async ({ page, adminApi }) => {
    const post = await createPost(adminApi, { audience: "ALUMNI" });

    await page.goto(`/announcements/${post.slug}`);

    await expect(page.getByText("Nie udało się załadować wpisu.")).toBeVisible();
    await expect(page.getByRole("link", { name: "zaloguj się", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: post.title })).toBeHidden();
  });

  test.describe("alumn", () => {
    test.use({ storageState: storageStatePath("alumn") });

    test("czyta ogłoszenie tylko dla alumnów", async ({ page, adminApi }) => {
      const post = await createPost(adminApi, { audience: "ALUMNI" });

      await page.goto(`/announcements/${post.slug}`);

      await expect(page.getByRole("heading", { level: 1, name: post.title })).toBeVisible();
    });
  });
});
