import { expect, test } from "../../fixtures/test";

test.describe("Strona informacyjna", { tag: "@smoke" }, () => {
  test("gość dowiaduje się, jak zacząć", async ({ page }) => {
    await page.goto("/info");

    await expect(
      page.getByRole("heading", { level: 1, name: "Czym jest platforma Klubu Alumnów?" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Jak zacząć" })).toBeVisible();
  });
});
