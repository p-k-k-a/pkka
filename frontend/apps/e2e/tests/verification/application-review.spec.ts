import { storageStatePath } from "../../env";
import { applicationStatus, submitApplication } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test.describe("Rozpatrywanie wniosków", () => {
  test.use({ storageState: storageStatePath("admin") });

  test("wniosek pokazuje dane wnioskodawcy", async ({ page, newPerson }) => {
    const applicant = await newPerson();
    const application = await submitApplication(applicant.api);

    await page.goto(`/dashboard/admin/applications/${application.id}`);

    await expect(page.getByText(applicant.account.email)).toBeVisible();
    await expect(page.getByText("Informatyka")).toBeVisible();
  });

  test("administrator akceptuje wniosek", async ({ page, adminApi, newPerson }) => {
    const applicant = await newPerson();
    const application = await submitApplication(applicant.api);
    await page.goto(`/dashboard/admin/applications/${application.id}`);

    await page.getByRole("button", { name: "Akceptuj" }).click();

    await expect.poll(() => applicationStatus(adminApi, application.id)).toBe("APPROVED");
  });

  test("administrator odrzuca wniosek z powodem", async ({ page, adminApi, newPerson }) => {
    const applicant = await newPerson();
    const application = await submitApplication(applicant.api);
    await page.goto(`/dashboard/admin/applications/${application.id}`);

    await page.getByRole("button", { name: "Odrzuć" }).click();
    await page.getByLabel("Powód odrzucenia (opcjonalnie)").fill("Brak dyplomu");
    await page.getByRole("button", { name: "Potwierdź odrzucenie" }).click();

    await expect.poll(() => applicationStatus(adminApi, application.id)).toBe("REJECTED");
  });
});
