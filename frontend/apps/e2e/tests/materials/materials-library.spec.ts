import { storageStatePath } from "../../env";
import { createMaterial, uniqueId } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test.describe("Biblioteka materiałów", () => {
  test.describe("alumn", () => {
    test.use({ storageState: storageStatePath("alumn") });

    test("wyszukuje materiał po tytule", async ({ adminApi, materialsLibrary }) => {
      const material = await createMaterial(adminApi);
      await materialsLibrary.goto();

      await materialsLibrary.search(material.title);

      await expect(materialsLibrary.material(material.title)).toBeVisible();
    });

    test("filtruje materiały według typu", async ({ adminApi, materialsLibrary }) => {
      const id = uniqueId();
      const slides = await createMaterial(adminApi, {
        title: `E2E slajdy ${id}`,
        type: "PRESENTATION",
      });
      const recording = await createMaterial(adminApi, {
        title: `E2E nagranie ${id}`,
        type: "RECORDING",
      });
      await materialsLibrary.goto();
      await materialsLibrary.search(id);

      await materialsLibrary.showType("Prezentacja");

      await expect(materialsLibrary.material(slides.title)).toBeVisible();
      await expect(materialsLibrary.material(recording.title)).toBeHidden();
    });

    test("widzi materiał tylko dla alumnów", async ({ adminApi, materialsLibrary }) => {
      const material = await createMaterial(adminApi, { audience: "ALL_ALUMNI" });
      await materialsLibrary.goto();

      await materialsLibrary.search(material.title);

      await expect(materialsLibrary.material(material.title)).toBeVisible();
    });
  });

  test.describe("niezweryfikowany użytkownik", () => {
    test.use({ storageState: storageStatePath("user") });

    test("nie widzi materiału tylko dla alumnów", async ({ adminApi, materialsLibrary }) => {
      const material = await createMaterial(adminApi, { audience: "ALL_ALUMNI" });
      await materialsLibrary.goto();

      await materialsLibrary.search(material.title);

      await expect(materialsLibrary.noResults).toBeVisible();
    });
  });
});
