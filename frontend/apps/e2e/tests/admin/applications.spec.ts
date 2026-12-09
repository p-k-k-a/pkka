import { storageStatePath } from "../../env";
import { Api } from "../../fixtures/api";
import { applicationStatus, submitApplication, type CreatedApplication } from "../../fixtures/data";
import { createAccount } from "../../fixtures/keycloak";
import { signIn } from "../../fixtures/login";
import { expect, test } from "../../fixtures/test";

test.use({ storageState: storageStatePath("admin") });

// An application from a new account, submitted in a browser context of its own so the admin's
// page stays signed in as the admin.
async function applicationFromNewAccount(
  browser: import("@playwright/test").Browser,
): Promise<CreatedApplication> {
  const context = await browser.newContext({ storageState: undefined });
  const page = await context.newPage();
  await signIn(page, await createAccount());
  const application = await submitApplication(new Api(page.request));
  await context.close();
  return application;
}

test("akceptacja wniosku", async ({ page, browser, adminApi }) => {
  const application = await applicationFromNewAccount(browser);
  await page.goto(`/dashboard/applications/${application.id}`);

  await page.getByRole("button", { name: "Akceptuj" }).click();

  await expect.poll(() => applicationStatus(adminApi, application.id)).toBe("APPROVED");
});

test("odrzucenie wniosku z powodem", async ({ page, browser, adminApi }) => {
  const application = await applicationFromNewAccount(browser);
  await page.goto(`/dashboard/applications/${application.id}`);

  await page.getByRole("button", { name: "Odrzuć" }).click();
  await page.getByLabel("Powód odrzucenia (opcjonalnie)").fill("Brak dyplomu");
  await page.getByRole("button", { name: "Potwierdź odrzucenie" }).click();

  await expect.poll(() => applicationStatus(adminApi, application.id)).toBe("REJECTED");
});
