import { storageStatePath } from "../../env";
import { answerSurvey, createSurvey, uniqueId, type CreatedSurvey } from "../../fixtures/data";
import { card } from "../../pages/card";
import { expect, test } from "../../fixtures/test";

test.describe("Zarządzanie ankietami", () => {
  test.use({ storageState: storageStatePath("admin") });

  test("administrator publikuje ankietę", async ({ page }) => {
    const title = `E2E nowa ankieta ${uniqueId()}`;
    await page.goto("/dashboard/admin/surveys/new");

    await page.getByRole("textbox", { name: "Tytuł" }).fill(title);
    await page.getByRole("textbox", { name: "Treść pytania" }).fill("Czy polecisz klub znajomym?");
    await page.getByRole("textbox", { name: "Pytanie 1, odpowiedź 1" }).fill("Tak");
    await page.getByRole("textbox", { name: "Pytanie 1, odpowiedź 2" }).fill("Nie");
    const published = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" && response.url().endsWith("/api/admin/surveys"),
    );
    await page.getByRole("button", { name: "Opublikuj ankietę" }).click();

    await expect(page).toHaveURL("/dashboard/admin/surveys");
    // The list grows with every run, so the survey is checked on its own page.
    const { id } = (await (await published).json()) as CreatedSurvey;
    await page.goto(`/dashboard/admin/surveys/${id}`);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  });

  test("ankieta bez treści pytania nie zostaje opublikowana", async ({ page }) => {
    await page.goto("/dashboard/admin/surveys/new");

    await page.getByRole("textbox", { name: "Tytuł" }).fill(`E2E bez pytania ${uniqueId()}`);
    await page.getByRole("button", { name: "Opublikuj ankietę" }).click();

    await expect(page.getByText("Uzupełnij zaznaczone pola ankiety.")).toBeVisible();
    await expect(page).toHaveURL("/dashboard/admin/surveys/new");
  });

  test("wyniki pokazują odpowiedzi alumnów", async ({ page, adminApi, newPerson }) => {
    const survey = await createSurvey(adminApi);
    const respondent = await newPerson({ alumn: true });
    await answerSurvey(respondent.api, survey);

    await page.goto(`/dashboard/admin/surveys/${survey.id}`);

    const results = page.getByRole("region", { name: "Wyniki" });
    await expect(results.getByRole("listitem").filter({ hasText: "Tak" })).toHaveText(
      /Tak\s*1 \(100%\)/,
    );
    await expect(results.getByRole("listitem").filter({ hasText: "Nie" })).toHaveText(
      /Nie\s*0 \(0%\)/,
    );
  });

  test("administrator kończy ankietę przed terminem", async ({ page, adminApi }) => {
    const survey = await createSurvey(adminApi);
    await page.goto(`/dashboard/admin/surveys/${survey.id}`);

    await page.getByRole("button", { name: "Zakończ teraz" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Zakończ ankietę" }).click();

    await expect(page.getByText("Ankieta zakończona")).toBeVisible();
    await expect
      .poll(
        async () => (await adminApi.get<CreatedSurvey>(`/api/admin/surveys/${survey.id}`)).status,
      )
      .toBe("CLOSED");
  });

  test("administrator usuwa ankietę bez odpowiedzi", async ({ page, adminApi }) => {
    const survey = await createSurvey(adminApi);
    // The admin list shows the newest first, so the survey just made is on the first page.
    await page.goto("/dashboard/admin/surveys");

    await card(page, survey.title).getByRole("button", { name: "Usuń" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Usuń ankietę" }).click();

    await expect(page.getByRole("heading", { name: survey.title })).toBeHidden();
  });
});
