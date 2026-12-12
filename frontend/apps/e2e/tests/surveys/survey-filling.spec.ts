import { storageStatePath } from "../../env";
import { answerSurvey, closeSurvey, createSurvey, inAnHour } from "../../fixtures/data";
import { card } from "../../pages/card";
import { expect, test } from "../../fixtures/test";

// Each test makes its own survey: a person fills a survey only once.
test.describe("Wypełnianie ankiet", () => {
  test.describe("alumn", () => {
    test.use({ storageState: storageStatePath("alumn") });

    test("wypełnia ankietę", async ({ page, adminApi }) => {
      const survey = await createSurvey(adminApi, { endsAt: inAnHour() });
      await page.goto("/dashboard/surveys");

      await card(page, survey.title).getByRole("link", { name: "Wypełnij ankietę" }).click();
      await page.getByRole("radio", { name: "Tak" }).check();
      await page.getByRole("textbox", { name: /Co możemy poprawić\?/ }).fill("Nic, było świetnie.");
      await page.getByRole("button", { name: "Wyślij odpowiedzi" }).click();

      await expect(page.getByText("Dziękujemy za wypełnienie ankiety")).toBeVisible();
    });

    test("nie wyśle ankiety bez odpowiedzi na pytanie obowiązkowe", async ({ page, adminApi }) => {
      const survey = await createSurvey(adminApi);
      await page.goto(`/dashboard/surveys/${survey.id}`);

      await page.getByRole("textbox", { name: /Co możemy poprawić\?/ }).fill("Tylko ta odpowiedź.");
      await page.getByRole("button", { name: "Wyślij odpowiedzi" }).click();

      await expect(page.getByText("Odpowiedz na to pytanie.")).toBeVisible();
      await expect(page.getByText("Dziękujemy za wypełnienie ankiety")).toBeHidden();
    });

    test("nie wypełni tej samej ankiety drugi raz", async ({ page, api, adminApi }) => {
      const survey = await createSurvey(adminApi);
      await answerSurvey(api, survey);

      await page.goto(`/dashboard/surveys/${survey.id}`);

      await expect(page.getByText("Ta ankieta jest już wypełniona")).toBeVisible();
      await expect(page.getByRole("button", { name: "Wyślij odpowiedzi" })).toBeHidden();
    });

    test("wypełniona ankieta znika z listy ankiet", async ({ page, api, adminApi }) => {
      const survey = await createSurvey(adminApi, { endsAt: inAnHour() });
      await answerSurvey(api, survey);

      await page.goto("/dashboard/surveys");

      await expect(page.getByRole("heading", { level: 1, name: "Ankiety" })).toBeVisible();
      await expect(page.getByRole("heading", { name: survey.title })).toBeHidden();
    });

    test("nie wypełni ankiety zakończonej przez administratora", async ({ page, adminApi }) => {
      const survey = await createSurvey(adminApi);
      await closeSurvey(adminApi, survey.id);

      await page.goto(`/dashboard/surveys/${survey.id}`);

      await expect(page.getByText("Ta ankieta jest już zakończona")).toBeVisible();
    });
  });

  test.describe("niezweryfikowany użytkownik", () => {
    test.use({ storageState: storageStatePath("user") });

    test("widzi ankietę dla wszystkich zalogowanych", async ({ page, adminApi }) => {
      const survey = await createSurvey(adminApi, { audience: "ALL_USERS", endsAt: inAnHour() });

      await page.goto("/dashboard/surveys");

      await expect(page.getByRole("heading", { name: survey.title })).toBeVisible();
    });

    test("nie widzi ankiety tylko dla alumnów", async ({ page, adminApi }) => {
      const survey = await createSurvey(adminApi, { audience: "VERIFIED_ALUMNI" });

      await page.goto(`/dashboard/surveys/${survey.id}`);

      await expect(page.getByText("Nie znaleziono ankiety")).toBeVisible();
    });
  });
});
