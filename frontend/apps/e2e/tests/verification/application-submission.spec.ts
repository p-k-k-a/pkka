import type { Page } from "@playwright/test";
import { submitApplication } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

/** Every required field of the form but the two consents. */
async function fillRequiredFields(page: Page) {
  await page.getByLabel("Telefon kontaktowy").fill("600 700 800");
  await page.getByRole("combobox", { name: /^Wydział/ }).selectOption("WI");
  await page.getByLabel("Kierunek studiów").fill("Informatyka");
  await page.getByRole("combobox", { name: /^Rodzaj studiów/ }).selectOption("MASTER");
  await page.getByLabel("Rok ukończenia (lub planowany)").fill("2020");
}

const privacyConsent = (page: Page) =>
  page.getByRole("checkbox", { name: /^Zapoznałem\/am się z informacją o przetwarzaniu/ });
const dataConsent = (page: Page) =>
  page.getByRole("checkbox", { name: /^Wyrażam zgodę na przetwarzanie/ });

// A new account in each test: an application changes the account for good.
test.describe("Wniosek o status alumna", () => {
  test("użytkownik składa wniosek", async ({ page, freshAccount: _ }) => {
    await page.goto("/dashboard/verification");

    await fillRequiredFields(page);
    await privacyConsent(page).check();
    await dataConsent(page).check();
    await page.getByRole("button", { name: "Wyślij wniosek" }).click();

    await expect(
      page.getByText("Twój wniosek został złożony. Poniżej znajdują się przesłane dane."),
    ).toBeVisible();
  });

  test("wniosek bez zgód nie zostaje wysłany", async ({ page, freshAccount: _ }) => {
    await page.goto("/dashboard/verification");

    await fillRequiredFields(page);
    await page.getByRole("button", { name: "Wyślij wniosek" }).click();

    await expect(page.getByRole("button", { name: "Wyślij wniosek" })).toBeVisible();
    await expect(page.getByText("Twój wniosek został złożony.", { exact: false })).toBeHidden();
  });

  test("odrzucony wniosek pokazuje powód i pozwala złożyć go ponownie", async ({
    page,
    api,
    adminApi,
    freshAccount: _,
  }) => {
    const application = await submitApplication(api);
    await adminApi.post(`/api/admin/applications/${application.id}/reject`, {
      reason: "Brak potwierdzenia ukończenia studiów",
    });

    await page.goto("/dashboard/verification");

    await expect(page.getByText("Brak potwierdzenia ukończenia studiów")).toBeVisible();
    await expect(page.getByRole("button", { name: "Złóż ponownie" })).toBeVisible();
  });
});
