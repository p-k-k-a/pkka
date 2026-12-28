import { uniqueId } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test.describe("Kontakty alumnów", () => {
  // A new alumn, as the fixed one's contacts are shared with every other test.
  test("alumn dodaje kontakt na profilu, widzi go wśród kontaktów i usuwa", async ({
    page,
    freshAlumn: _,
    alumniDirectory,
    newPerson,
  }) => {
    const id = uniqueId();
    await newPerson({ alumn: true, firstName: "Znajoma", lastName: `Osoba ${id}` });
    await newPerson({ alumn: true, firstName: "Obca", lastName: `Osoba ${id}` });
    const contact = alumniDirectory.alumn(`Znajoma Osoba ${id}`);
    const stranger = alumniDirectory.alumn(`Obca Osoba ${id}`);
    await alumniDirectory.goto();
    await alumniDirectory.search(id);

    await contact.click();
    await page.getByRole("button", { name: "Dodaj do kontaktów" }).click();
    await expect(page.getByRole("button", { name: "Usuń z kontaktów" })).toBeVisible();
    await page.goBack();
    await alumniDirectory.showContacts();

    await expect(alumniDirectory.contactCount(1)).toBeVisible();
    await expect(alumniDirectory.resultCount(2)).toBeVisible();
    await expect(contact).toBeVisible();
    await expect(stranger).toBeHidden();

    await contact.click();
    await page.getByRole("button", { name: "Usuń z kontaktów" }).click();
    await expect(page.getByRole("button", { name: "Dodaj do kontaktów" })).toBeVisible();
    await page.goBack();

    await expect(page.getByText("Nie masz jeszcze kontaktów.")).toBeVisible();
    await expect(alumniDirectory.contactCount(0)).toBeVisible();
    await expect(contact).toBeHidden();
  });

  test("wybór wszystkich po wejściu z linku do kontaktów przetrwa wizytę na profilu", async ({
    page,
    freshAlumn: _,
    alumniDirectory,
    newPerson,
  }) => {
    const id = uniqueId();
    await newPerson({ alumn: true, firstName: "Obca", lastName: `Osoba ${id}` });
    const stranger = alumniDirectory.alumn(`Obca Osoba ${id}`);
    // A full load with criteria in the address, as from a shared link.
    await page.goto(`/alumni?scope=contacts&q=${id}`);

    await page.getByRole("button", { name: /^Wszyscy/ }).click();
    await stranger.click();
    await page.getByRole("heading", { level: 1, name: `Obca Osoba ${id}` }).waitFor();
    await page.goBack();

    await expect(stranger).toBeVisible();
  });
});
