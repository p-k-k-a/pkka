import { expect, test } from "../../fixtures/test";

// A new alumn for each test: editing a profile changes what other tests would see.

test("profil pokazuje imię, nazwisko i e-mail", async ({ page, freshAlumn }) => {
  await page.goto("/dashboard/profile");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: `${freshAlumn.firstName} ${freshAlumn.lastName}`,
    }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: freshAlumn.email })).toBeVisible();
});

test("edycja stanowiska i firmy", async ({ page, freshAlumn: _ }) => {
  await page.goto("/dashboard/profile/edit");

  await page.getByRole("textbox", { name: "Stanowisko" }).fill("Senior Java Developer");
  await page.getByRole("textbox", { name: "Firma" }).fill("Firma E2E");
  await page.getByRole("button", { name: "Zapisz zmiany" }).click();

  await expect(page.getByText("Zmiany zostały zapisane.")).toBeVisible();
  await page.goto("/dashboard/profile");
  await expect(page.getByText("Senior Java Developer")).toBeVisible();
});

test("zgłoszenie chęci mentoringu", async ({ page, api, freshAlumn: _ }) => {
  await page.goto("/dashboard/profile/edit");

  await page.getByRole("switch", { name: "Jestem otwarty na mentoring" }).click();
  await page.getByRole("button", { name: "Zapisz zmiany" }).click();

  await expect(page.getByText("Zmiany zostały zapisane.")).toBeVisible();
  const profile = await api.get<{ willingToMentor: boolean }>("/api/profiles/me");
  expect(profile.willingToMentor).toBe(true);
});

test("ukrycie e-maila przed innymi alumnami", async ({ page, freshAlumn: _ }) => {
  await page.goto("/dashboard/profile/edit");

  await page.getByRole("switch", { name: "E-mail: widoczne dla alumnów" }).click();
  await page.getByRole("button", { name: "Zapisz zmiany" }).click();

  await expect(page.getByText("Zmiany zostały zapisane.")).toBeVisible();
  await page.goto("/dashboard/profile");
  await expect(page.getByRole("listitem").filter({ hasText: "E-mail" })).toContainText("Ukryte");
});

test("nieprawidłowy link do LinkedIna nie zostaje zapisany", async ({ page, freshAlumn: _ }) => {
  await page.goto("/dashboard/profile/edit");

  await page.getByRole("textbox", { name: "LinkedIn" }).fill("to nie jest link");
  await page.getByRole("button", { name: "Zapisz zmiany" }).click();

  await expect(page.getByText("Zmiany zostały zapisane.")).toBeHidden();
  await expect(page).toHaveURL("/dashboard/profile/edit");
});
