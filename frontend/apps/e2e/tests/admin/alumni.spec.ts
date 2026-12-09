import { storageStatePath } from "../../env";
import { uniqueId } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test.use({ storageState: storageStatePath("admin") });

test("administrator wyszukuje alumna i otwiera jego profil", async ({ page, newPerson }) => {
  const id = uniqueId();
  await newPerson({ alumn: true, firstName: "Adminowa", lastName: `Osoba ${id}` });
  await page.goto("/dashboard/admin/alumni");

  await page.getByRole("searchbox").fill(id);
  await expect(page.getByRole("link", { name: new RegExp(`Adminowa Osoba ${id}`) })).toHaveCount(1);
  // Let the debounced search settle in the URL before navigating away.
  await page.waitForURL(new RegExp(id));
  await page.getByRole("link", { name: new RegExp(`Adminowa Osoba ${id}`) }).click();

  await expect(page.getByRole("heading", { level: 1, name: `Adminowa Osoba ${id}` })).toBeVisible();
});
