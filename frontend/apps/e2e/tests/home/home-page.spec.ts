import { expect, test } from "../../fixtures/test";

test.describe("Strona główna", { tag: "@smoke" }, () => {
  test("gość widzi powitanie", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { level: 1, name: "Witaj w Klubie Alumnów" }),
    ).toBeVisible();
  });
});
