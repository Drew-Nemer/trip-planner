import { expect, type Page, test } from "@playwright/test";
import { Newcomer, nextMonth } from "./newcomer";

/** A trip with one dinner, and its panel open. */
async function openDinner(page: Page) {
  const fay = new Newcomer(page);
  await fay.startTrip("Bergen");
  await fay.openAddPanel();
  const day = nextMonth().secondWeekday;
  await fay.type(fay.addPanel.getByLabel("A plan"), `dinner ${day} 7pm`);
  await fay.tap(fay.addPanel.getByRole("button", { name: "Add", exact: true }));
  await expect(page.getByText(`Dinner is on ${day} at 7 PM`)).toBeVisible();
  await page.keyboard.press("Escape");
  // Not who stands at it on the path, and not "Bring back" once it is gone.
  const dinner = page
    .getByRole("button", { name: /Dinner/ })
    .and(page.locator("[data-open-plan], [data-open-plan] *"));
  // The path takes a moment to put everything in its place.
  await expect(dinner.first()).toBeInViewport();
  await fay.tap(dinner.first());
  const panel = page.locator("dialog.plan-panel[open]");
  await expect(panel).toBeVisible();
  // Two taps on one spot in a hurry count as one: see `double-tap.ts`.
  await page.waitForTimeout(700);
  return {
    fay,
    dinner,
    delete: async () => {
      await fay.tap(panel.getByRole("button", { name: "More" }));
      await fay.tap(panel.getByRole("menuitem", { name: /^Delete/ }));
    },
    deleted: page.getByText("Deleted Dinner", { exact: true }),
  };
}

test.describe("on a slow line", () => {
  // What passes the offline helper is out of the test's reach in Safari's engine.
  test.use({ serviceWorkers: "block" });

  test("a deleted plan is gone at once on a slow line, and Undo brings it back", async ({
    page,
  }) => {
    const plan = await openDinner(page);
    // However slow the machine is that runs this, no save is through before.
    let letThrough = () => {};
    const line = new Promise<void>((resolve) => {
      letThrough = resolve;
    });
    await page.route("**/*", async (route) => {
      if (route.request().method() === "POST") await line;
      await route.continue();
    });
    await plan.delete();
    await expect(plan.deleted).toBeVisible({ timeout: 1000 });
    await expect(plan.dinner.filter({ visible: true })).toHaveCount(0, {
      timeout: 100,
    });
    await plan.fay.tap(page.getByRole("button", { name: /at Dinner/ }));
    await expect(page.locator("dialog.plan-panel[open]")).toHaveCount(0);

    // Also in a hurry, while it is still being deleted.
    await page.waitForTimeout(600);
    await plan.fay.tap("Undo");
    letThrough();
    await expect(page.getByText("Put back", { exact: true })).toBeVisible();
    await expect(plan.dinner.first()).toBeVisible();
    await page.unrouteAll({ behavior: "wait" });
    await page.reload();
    await expect(plan.dinner.first()).toBeVisible();
  });
});

test("without a signal a deleted plan comes back", async ({
  page,
  context,
}) => {
  const plan = await openDinner(page);
  await context.setOffline(true);
  await plan.delete();
  await expect(page.getByText(/so this isn’t saved/)).toBeVisible();
  await expect(plan.dinner.first()).toBeVisible();
  await expect(plan.deleted).toBeHidden();
});
