import { storageStatePath } from "../../env";
import { createEvent } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test.use({ storageState: storageStatePath("alumn") });

test("zapis na wydarzenie", async ({ page, adminApi }) => {
  const event = await createEvent(adminApi);
  await page.goto(`/dashboard/events/${event.slug}`);

  await page.getByRole("button", { name: "Zapisz się", exact: true }).click();

  await expect(page.getByRole("main").getByText("Jesteś zapisany na to wydarzenie.")).toBeVisible();
});

test("wypis z wydarzenia", async ({ page, api, adminApi }) => {
  const event = await createEvent(adminApi);
  await api.post(`/api/events/${event.id}/registration`);
  await page.goto(`/dashboard/events/${event.slug}`);

  await page.getByRole("button", { name: "Wypisz się" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Wypisz się" }).click();

  await expect(page.getByRole("button", { name: "Zapisz się", exact: true })).toBeVisible();
});

test("na wydarzenie bez wolnych miejsc można zapisać się tylko na listę rezerwową", async ({
  page,
  adminApi,
}) => {
  const event = await createEvent(adminApi, { seatLimit: 0 });
  await page.goto(`/dashboard/events/${event.slug}`);

  await page.getByRole("button", { name: "Zapisz się na listę rezerwową" }).click();

  // The toast says the same, so the check stays on the page itself.
  await expect(
    page
      .getByRole("main")
      .getByText("Jesteś na liście rezerwowej. Dostaniesz miejsce, gdy ktoś zrezygnuje."),
  ).toBeVisible();
});
