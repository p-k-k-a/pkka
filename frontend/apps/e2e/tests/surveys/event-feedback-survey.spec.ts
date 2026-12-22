import { storageStatePath } from "../../env";
import type { Api } from "../../fixtures/api";
import {
  createEvent,
  eventInput,
  openedFeedbackSurvey,
  pastTimes,
  updateEvent,
  uniqueId,
  yesNoQuestion,
  type CreatedEvent,
} from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

/**
 * An event with a feedback survey, which `participant` signs up for and which then ends: the admin
 * moves it into the past. The backend opens the survey on its next survey round, every five
 * seconds in this stack.
 */
async function endedEventWithSurvey(admin: Api, participant: Api): Promise<CreatedEvent> {
  const input = eventInput({
    title: `E2E wydarzenie z ankietą ${uniqueId()}`,
    feedbackSurvey: { questions: [yesNoQuestion] },
  });
  const event = await createEvent(admin, input);
  await participant.post(`/api/events/${event.id}/registration`);
  await updateEvent(admin, event.id, { ...input, ...pastTimes() });
  return event;
}

test.describe("Ankieta po wydarzeniu", () => {
  test("uczestnik wypełnia ankietę po zakończeniu wydarzenia", async ({
    page,
    api,
    adminApi,
    freshAlumn: _,
  }) => {
    const event = await endedEventWithSurvey(adminApi, api);
    const surveyId = await openedFeedbackSurvey(api, event.id);

    await page.goto(`/dashboard/surveys/${surveyId}`);
    await page.getByRole("radio", { name: "Tak" }).check();
    await page.getByRole("button", { name: "Wyślij odpowiedzi" }).click();

    await expect(page.getByText("Dziękujemy za wypełnienie ankiety")).toBeVisible();
  });

  test.describe("alumn niezapisany na wydarzenie", () => {
    test.use({ storageState: storageStatePath("alumn") });

    test("nie ma dostępu do ankiety po nim", async ({ page, adminApi, newPerson }) => {
      const participant = await newPerson({ alumn: true });
      const event = await endedEventWithSurvey(adminApi, participant.api);
      const surveyId = await openedFeedbackSurvey(participant.api, event.id);

      await page.goto(`/dashboard/surveys/${surveyId}`);

      await expect(page.getByText("Nie znaleziono ankiety")).toBeVisible();
    });
  });

  test.describe("administrator", () => {
    test.use({ storageState: storageStatePath("admin") });

    test("dołącza ankietę do nowego wydarzenia", async ({ page, adminApi }) => {
      await page.goto("/dashboard/admin/events/new");
      await page.getByLabel("Tytuł").fill(`E2E wydarzenie z ankietą ${uniqueId()}`);
      await page.getByLabel("Start").fill("2030-05-14T18:00");
      await page.getByLabel("Koniec").fill("2030-05-14T20:00");

      await page.getByRole("checkbox", { name: "Zapytaj uczestników o opinię" }).check();
      const created = page.waitForResponse(
        (response) =>
          response.request().method() === "POST" && response.url().endsWith("/api/admin/events"),
      );
      await page.getByRole("button", { name: "Opublikuj wydarzenie" }).click();

      await expect(page).toHaveURL("/dashboard/admin/events");
      // The survey is not shown anywhere until the event ends, so it is checked on the event.
      const { slug } = (await (await created).json()) as CreatedEvent;
      const saved = await adminApi.get<{ feedbackSurvey?: { id: string } }>(
        `/api/admin/events/by-slug/${slug}`,
      );
      expect(saved.feedbackSurvey).toBeDefined();
    });
  });
});
