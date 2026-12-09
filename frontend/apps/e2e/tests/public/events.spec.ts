import { createEvent } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test("gość widzi szczegóły publicznego wydarzenia", async ({ page, adminApi }) => {
  const event = await createEvent(adminApi, { audience: "PUBLIC" });

  await page.goto(`/events/${event.slug}`);

  await expect(page.getByRole("heading", { level: 1, name: event.title })).toBeVisible();
  await expect(page.getByText("Wydarzenie utworzone przez test end-to-end.")).toBeVisible();
});

test("gość nie widzi wydarzenia tylko dla alumnów", async ({ page, adminApi }) => {
  const event = await createEvent(adminApi, { audience: "ALL_ALUMNI" });

  await page.goto(`/events/${event.slug}`);

  await expect(page.getByText("Nie udało się załadować wydarzenia.")).toBeVisible();
  await expect(page.getByRole("heading", { name: event.title })).toBeHidden();
});

test("gość chcący się zapisać trafia do logowania", async ({ page, adminApi }) => {
  const event = await createEvent(adminApi, { audience: "PUBLIC" });
  await page.goto(`/events/${event.slug}`);

  await page.getByRole("button", { name: "Zapisz się", exact: true }).click();

  await expect(page).toHaveURL("/login");
});

test("zakończone wydarzenie prowadzi z powrotem do archiwum", async ({ page, adminApi }) => {
  const event = await createEvent(adminApi, {
    audience: "PUBLIC",
    startsAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    endsAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  });

  await page.goto(`/events/${event.slug}`);

  await expect(page.getByRole("link", { name: "Wróć do archiwum" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Zapisz się", exact: true })).toBeHidden();
});
