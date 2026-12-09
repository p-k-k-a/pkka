import { storageStatePath } from "../../env";
import {
  createTopicGroup,
  requestTopicGroup,
  uniqueId,
  type TopicGroupRequest,
} from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

// Each group is coordinated by a new alumn: one person can have only so many requests open.

test.describe("alumn", () => {
  test.use({ storageState: storageStatePath("alumn") });

  test("dołączenie do grupy tematycznej", async ({ page, adminApi, newPerson }) => {
    const coordinator = await newPerson({ alumn: true });
    const group = await createTopicGroup(coordinator.api, adminApi);
    await page.goto(`/dashboard/groups/${group.slug}`);

    await page.getByRole("button", { name: "Dołącz" }).click();

    await expect(page.getByRole("button", { name: "Opuść" })).toBeVisible();
  });

  test("opuszczenie grupy tematycznej", async ({ page, api, adminApi, newPerson }) => {
    const coordinator = await newPerson({ alumn: true });
    const group = await createTopicGroup(coordinator.api, adminApi);
    await api.put(`/api/alumni/topic-groups/${group.id}/members/me`);
    await page.goto(`/dashboard/groups/${group.slug}`);

    await page.getByRole("button", { name: "Opuść" }).click();

    await expect(page.getByRole("button", { name: "Dołącz" })).toBeVisible();
  });
});

test("wniosek o nową grupę czeka na rozpatrzenie", async ({ page, freshAlumn: _ }) => {
  const name = `E2E grupa ${uniqueId()}`;
  await page.goto("/dashboard/groups/new");

  await page.locator("#topicGroupName").fill(name);
  await page.locator("#topicGroupDescription").fill("Grupa zgłoszona przez test end-to-end.");
  await page.getByRole("button", { name: "Wyślij wniosek" }).click();

  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByText("W trakcie rozpatrywania")).toBeVisible();
});

test.describe("administrator", () => {
  test.use({ storageState: storageStatePath("admin") });

  test("akceptacja wniosku o grupę", async ({ page, newPerson }) => {
    const requester = await newPerson({ alumn: true });
    const request = await requestTopicGroup(requester.api);
    await page.goto("/dashboard/admin/groups");
    const card = page
      .locator('[data-slot="card"]')
      .filter({ has: page.getByRole("heading", { name: request.name }) });

    await card.getByRole("button", { name: "Akceptuj" }).click();

    await expect(card).toBeHidden();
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
