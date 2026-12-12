import { storageStatePath } from "../../env";
import { uniqueId, type CreatedEvent } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test.describe("Zarządzanie wydarzeniami", () => {
  test.use({ storageState: storageStatePath("admin") });

  test("administrator tworzy wydarzenie", async ({ page }) => {
    const title = `E2E nowe wydarzenie ${uniqueId()}`;
    await page.goto("/dashboard/admin/events/new");

    await page.getByLabel("Tytuł").fill(title);
    await page.getByLabel("Start").fill("2030-05-14T18:00");
    await page.getByLabel("Koniec").fill("2030-05-14T20:00");
    const created = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" && response.url().endsWith("/api/admin/events"),
    );
    await page.getByRole("button", { name: "Opublikuj wydarzenie" }).click();

    await expect(page).toHaveURL("/dashboard/admin/events");
    // The list grows with every run, so the new event is checked on its own page.
    const { slug } = (await (await created).json()) as CreatedEvent;
    await page.goto(`/dashboard/admin/events/${slug}`);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  });

  test("wydarzenie nie zapisze się, gdy koniec jest przed startem", async ({ page }) => {
    await page.goto("/dashboard/admin/events/new");

    await page.getByLabel("Tytuł").fill(`E2E błędny termin ${uniqueId()}`);
    await page.getByLabel("Start").fill("2030-05-14T20:00");
    await page.getByLabel("Koniec").fill("2030-05-14T18:00");

    await expect(page.getByRole("button", { name: "Opublikuj wydarzenie" })).toBeDisabled();
  });
});
