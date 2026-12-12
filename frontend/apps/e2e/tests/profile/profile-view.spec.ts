import { expect, test } from "../../fixtures/test";

test.describe("Podgląd profilu", () => {
  test("alumn widzi swoje imię, nazwisko i e-mail", async ({ page, freshAlumn }) => {
    await page.goto("/dashboard/profile");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: `${freshAlumn.firstName} ${freshAlumn.lastName}`,
      }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: freshAlumn.email })).toBeVisible();
  });
});
