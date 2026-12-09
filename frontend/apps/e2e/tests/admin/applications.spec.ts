import { storageStatePath } from "../../env";
import { applicationStatus, submitApplication } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test.use({ storageState: storageStatePath("admin") });

test("akceptacja wniosku", async ({ page, adminApi, newPerson }) => {
  const applicant = await newPerson();
  const application = await submitApplication(applicant.api);
  await page.goto(`/dashboard/applications/${application.id}`);

  await page.getByRole("button", { name: "Akceptuj" }).click();

  await expect.poll(() => applicationStatus(adminApi, application.id)).toBe("APPROVED");
});

test("odrzucenie wniosku z powodem", async ({ page, adminApi, newPerson }) => {
  const applicant = await newPerson();
  const application = await submitApplication(applicant.api);
  await page.goto(`/dashboard/applications/${application.id}`);

  await page.getByRole("button", { name: "Odrzuć" }).click();
  await page.getByLabel("Powód odrzucenia (opcjonalnie)").fill("Brak dyplomu");
  await page.getByRole("button", { name: "Potwierdź odrzucenie" }).click();

  await expect.poll(() => applicationStatus(adminApi, application.id)).toBe("REJECTED");
});

test("wniosek pokazuje dane wnioskodawcy", async ({ page, newPerson }) => {
  const applicant = await newPerson();
  const application = await submitApplication(applicant.api);

  await page.goto(`/dashboard/applications/${application.id}`);

  await expect(page.getByText(applicant.account.email)).toBeVisible();
  await expect(page.getByText("Informatyka")).toBeVisible();
});
