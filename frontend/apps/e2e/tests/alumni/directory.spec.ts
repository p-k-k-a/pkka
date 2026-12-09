import { storageStatePath } from "../../env";
import { uniqueId } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test.use({ storageState: storageStatePath("alumn") });

// The directory holds every alumn the tests ever approved, so each test searches for a random id
// it put in the people's last names.

test("wyszukiwanie alumna po nazwisku", async ({ page, newPerson }) => {
  const id = uniqueId();
  await newPerson({ alumn: true, firstName: "Szukana", lastName: `Osoba ${id}` });
  await page.goto("/dashboard/alumni");

  await page.getByRole("searchbox", { name: "Szukaj alumnów" }).fill(id);

  await expect(page.getByText("Znaleziono: 1")).toBeVisible();
  await expect(page.getByRole("heading", { name: `Szukana Osoba ${id}` })).toBeVisible();
});

test("filtr pokazuje tylko chętnych do mentoringu", async ({ page, newPerson }) => {
  const id = uniqueId();
  const mentor = await newPerson({ alumn: true, firstName: "Mentor", lastName: `Grupa ${id}` });
  await mentor.api.patch("/api/profiles/me", { willingToMentor: true });
  await newPerson({ alumn: true, firstName: "Bezmentora", lastName: `Grupa ${id}` });
  await page.goto("/dashboard/alumni");
  await page.getByRole("searchbox", { name: "Szukaj alumnów" }).fill(id);
  await expect(page.getByText("Znaleziono: 2")).toBeVisible();

  await page.getByRole("checkbox", { name: "Tylko chętni do mentoringu" }).check();

  await expect(page.getByText("Znaleziono: 1")).toBeVisible();
  await expect(page.getByRole("heading", { name: `Mentor Grupa ${id}` })).toBeVisible();
  await expect(page.getByRole("heading", { name: `Bezmentora Grupa ${id}` })).toBeHidden();
});

test("profil alumna z katalogu", async ({ page, newPerson }) => {
  const id = uniqueId();
  const alumn = await newPerson({ alumn: true, firstName: "Profilowa", lastName: `Osoba ${id}` });
  await alumn.api.patch("/api/profiles/me", {
    currentPosition: "Backend Developer",
    company: "Firma E2E",
  });
  await page.goto("/dashboard/alumni");
  await page.getByRole("searchbox", { name: "Szukaj alumnów" }).fill(id);
  // The search reaches the URL after a debounce, which would undo a click made before it.
  await expect(page.getByText("Znaleziono: 1")).toBeVisible();

  await page.getByRole("link", { name: new RegExp(`Profilowa Osoba ${id}`) }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: `Profilowa Osoba ${id}` }),
  ).toBeVisible();
  await expect(page.getByText("Backend Developer")).toBeVisible();
});

test("alumn z ukrytym imieniem i nazwiskiem nie pojawia się w katalogu", async ({
  page,
  newPerson,
}) => {
  const id = uniqueId();
  const hidden = await newPerson({ alumn: true, firstName: "Ukryta", lastName: `Osoba ${id}` });
  await hidden.api.patch("/api/profiles/me", { visibility: { name: false } });
  await page.goto("/dashboard/alumni");

  await page.getByRole("searchbox", { name: "Szukaj alumnów" }).fill(id);

  await expect(page.getByText("Brak alumnów spełniających kryteria.")).toBeVisible();
});
