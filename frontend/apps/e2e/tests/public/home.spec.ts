import { expect, test } from "../../fixtures/test";

test("strona główna wita gościa", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 1, name: "Witaj w Klubie Alumnów" }),
  ).toBeVisible();
});

test("gość wchodzący do panelu wraca na stronę główną", async ({ page }) => {
  await page.goto("/dashboard/profile");

  await expect(page).toHaveURL("/");
});
