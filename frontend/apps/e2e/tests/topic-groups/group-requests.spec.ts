import { storageStatePath } from "../../env";
import { requestTopicGroup, uniqueId, type TopicGroupRequest } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

test.describe("Wnioski o nowe grupy tematyczne", () => {
  // A new alumn: a request stays on the account, and one person may have only so many open.
  test("alumn składa wniosek o nową grupę", async ({ page, freshAlumn: _ }) => {
    const name = `E2E grupa ${uniqueId()}`;
    await page.goto("/dashboard/groups/new");

    await page.getByRole("textbox", { name: "Nazwa grupy" }).fill(name);
    await page
      .getByRole("textbox", { name: "Opis" })
      .fill("Grupa zgłoszona przez test end-to-end.");
    await page.getByRole("button", { name: "Wyślij wniosek" }).click();

    await expect(page.getByRole("heading", { name })).toBeVisible();
    await expect(page.getByText("W trakcie rozpatrywania")).toBeVisible();
  });

  test.describe("administrator", () => {
    test.use({ storageState: storageStatePath("admin") });

    test("akceptuje wniosek o grupę", async ({ page, newPerson }) => {
      const requester = await newPerson({ alumn: true });
      const request = await requestTopicGroup(requester.api);
      await page.goto("/dashboard/admin/groups");
      // Groups and requests are both cards named after the group; only a request has "Zgłasza".
      const requestItem = page
        .getByRole("button", { name: request.name })
        .filter({ hasText: "Zgłasza" });

      await requestItem.click();
      await page
        .getByRole("dialog", { name: request.name })
        .getByRole("button", { name: "Akceptuj" })
        .click();

      await expect(requestItem).toBeHidden();
      await expect
        .poll(async () => {
          const requests = await requester.api.get<TopicGroupRequest[]>(
            "/api/alumni/me/topic-group-requests",
          );
          return requests.find((mine) => mine.id === request.id)?.status;
        })
        .toBe("APPROVED");
    });
  });
});
