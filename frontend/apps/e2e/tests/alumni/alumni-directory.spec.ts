import { storageStatePath } from "../../env";
import { uniqueId } from "../../fixtures/data";
import { AlumniDirectoryPage } from "../../pages/alumni-directory-page";
import { expect, test } from "../../fixtures/test";

// The directory holds every alumn the tests ever approved, so each test puts a random id in its
// people's last names and searches for that.
test.describe("Katalog alumnów", () => {
  test.describe("alumn", () => {
    test.use({ storageState: storageStatePath("alumn") });

    test("wyszukuje alumna po nazwisku", async ({ alumniDirectory, newPerson }) => {
      const id = uniqueId();
      await newPerson({ alumn: true, firstName: "Szukana", lastName: `Osoba ${id}` });
      await alumniDirectory.goto();

      await alumniDirectory.search(id);

      await expect(alumniDirectory.resultCount(1)).toBeVisible();
      await expect(alumniDirectory.alumn(`Szukana Osoba ${id}`)).toBeVisible();
    });

    test("filtruje chętnych do mentoringu", async ({ alumniDirectory, newPerson }) => {
      const id = uniqueId();
      const mentor = await newPerson({ alumn: true, firstName: "Mentor", lastName: `Grupa ${id}` });
      await mentor.api.patch("/api/profiles/me", { willingToMentor: true });
      await newPerson({ alumn: true, firstName: "Bezmentora", lastName: `Grupa ${id}` });
      await alumniDirectory.goto();
      await alumniDirectory.search(id);
      await expect(alumniDirectory.resultCount(2)).toBeVisible();

      await alumniDirectory.mentorsOnly.check();

      await expect(alumniDirectory.resultCount(1)).toBeVisible();
      await expect(alumniDirectory.alumn(`Mentor Grupa ${id}`)).toBeVisible();
      await expect(alumniDirectory.alumn(`Bezmentora Grupa ${id}`)).toBeHidden();
    });

    test("otwiera profil alumna z katalogu", async ({ page, alumniDirectory, newPerson }) => {
      const id = uniqueId();
      const alumn = await newPerson({
        alumn: true,
        firstName: "Profilowa",
        lastName: `Osoba ${id}`,
      });
      await alumn.api.patch("/api/profiles/me", {
        currentPosition: "Backend Developer",
        company: "Firma E2E",
      });
      await alumniDirectory.goto();
      await alumniDirectory.search(id);

      await alumniDirectory.alumn(`Profilowa Osoba ${id}`).click();

      await expect(
        page.getByRole("heading", { level: 1, name: `Profilowa Osoba ${id}` }),
      ).toBeVisible();
      await expect(page.getByText("Backend Developer")).toBeVisible();
    });

    test("nie pokazuje alumna, który ukrył imię i nazwisko", async ({
      alumniDirectory,
      newPerson,
    }) => {
      const id = uniqueId();
      const hidden = await newPerson({ alumn: true, firstName: "Ukryta", lastName: `Osoba ${id}` });
      await hidden.api.patch("/api/profiles/me", { visibility: { name: false } });
      await alumniDirectory.goto();

      await alumniDirectory.search(id);

      await expect(alumniDirectory.noResults).toBeVisible();
    });
  });

  test.describe("administrator", () => {
    test.use({ storageState: storageStatePath("admin") });

    test("wyszukuje alumna i otwiera jego profil", async ({ page, newPerson }) => {
      const id = uniqueId();
      await newPerson({ alumn: true, firstName: "Adminowa", lastName: `Osoba ${id}` });
      const directory = new AlumniDirectoryPage(page, "/dashboard/admin/alumni");
      await directory.goto();
      await directory.search(id);

      await directory.alumn(`Adminowa Osoba ${id}`).click();

      await expect(
        page.getByRole("heading", { level: 1, name: `Adminowa Osoba ${id}` }),
      ).toBeVisible();
    });
  });
});
