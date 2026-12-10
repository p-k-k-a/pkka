import { storageStatePath } from "../../env";
import { createTopicGroup } from "../../fixtures/data";
import { expect, test } from "../../fixtures/test";

// Each group is coordinated by a new alumn, so the e2e alumn joining it is an ordinary member.
test.describe("Członkostwo w grupach tematycznych", () => {
  test.use({ storageState: storageStatePath("alumn") });

  test("alumn dołącza do grupy", async ({ page, adminApi, newPerson }) => {
    const coordinator = await newPerson({ alumn: true });
    const group = await createTopicGroup(coordinator.api, adminApi);
    await page.goto(`/dashboard/groups/${group.slug}`);

    await page.getByRole("button", { name: "Dołącz" }).click();

    await expect(page.getByRole("button", { name: "Opuść" })).toBeVisible();
  });

  test("alumn opuszcza grupę", async ({ page, api, adminApi, newPerson }) => {
    const coordinator = await newPerson({ alumn: true });
    const group = await createTopicGroup(coordinator.api, adminApi);
    await api.put(`/api/alumni/topic-groups/${group.id}/members/me`);
    await page.goto(`/dashboard/groups/${group.slug}`);

    await page.getByRole("button", { name: "Opuść" }).click();

    await expect(page.getByRole("button", { name: "Dołącz" })).toBeVisible();
  });
});
