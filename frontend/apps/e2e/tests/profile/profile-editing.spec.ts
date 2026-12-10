import { expect, test } from "../../fixtures/test";

// A new alumn in each test: an edited profile would change what other tests see.
test.describe("Edycja profilu", () => {
  test.beforeEach(async ({ page, freshAlumn: _ }) => {
    await page.goto("/dashboard/profile/edit");
  });

  test("alumn zmienia stanowisko i firmę", async ({ page }) => {
    await page.getByRole("textbox", { name: "Stanowisko" }).fill("Senior Java Developer");
    await page.getByRole("textbox", { name: "Firma" }).fill("Firma E2E");
    await page.getByRole("button", { name: "Zapisz zmiany" }).click();

    await expect(page.getByText("Zmiany zostały zapisane.")).toBeVisible();
    await page.goto("/dashboard/profile");
    await expect(page.getByText("Senior Java Developer")).toBeVisible();
  });

  test("alumn zgłasza chęć mentoringu", async ({ page, api }) => {
    await page.getByRole("switch", { name: "Jestem otwarty na mentoring" }).click();
    await page.getByRole("button", { name: "Zapisz zmiany" }).click();

    await expect(page.getByText("Zmiany zostały zapisane.")).toBeVisible();
    await expect
      .poll(
        async () =>
          (await api.get<{ willingToMentor: boolean }>("/api/profiles/me")).willingToMentor,
      )
      .toBe(true);
  });

  test("alumn ukrywa e-mail przed innymi alumnami", async ({ page }) => {
    await page.getByRole("switch", { name: "E-mail: widoczne dla alumnów" }).click();
    await page.getByRole("button", { name: "Zapisz zmiany" }).click();

    await expect(page.getByText("Zmiany zostały zapisane.")).toBeVisible();
    await page.goto("/dashboard/profile");
    await expect(page.getByRole("listitem").filter({ hasText: "E-mail" })).toContainText("Ukryte");
  });

  test("nieprawidłowy link do LinkedIna nie zostaje zapisany", async ({ page }) => {
    await page.getByRole("textbox", { name: "LinkedIn" }).fill("to nie jest link");
    await page.getByRole("button", { name: "Zapisz zmiany" }).click();

    await expect(page.getByText("Zmiany zostały zapisane.")).toBeHidden();
    await expect(page).toHaveURL("/dashboard/profile/edit");
  });
});
