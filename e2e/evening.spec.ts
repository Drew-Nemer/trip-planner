import { expect, type Page, test } from "@playwright/test";
import { Newcomer, nextMonth } from "./newcomer";

/** A museum in the morning with no hour, opened where its time is picked. */
async function openTime(page: Page) {
  const kim = new Newcomer(page);
  await kim.startTrip("Bergen");
  await kim.openAddPanel();
  const day = nextMonth().secondWeekday;
  await kim.type(kim.addPanel.getByLabel("A plan"), `museum ${day} morning`);
  await kim.tap(kim.addPanel.getByRole("button", { name: "Add", exact: true }));
  await expect(page.getByText(/^Museum is /)).toBeVisible();
  await page.keyboard.press("Escape");
  // The path takes a moment to put everything in its place.
  const museum = page.getByRole("button", { name: /Museum/ }).first();
  await expect(museum).toBeInViewport();
  await kim.tap(museum);
  const panel = page.locator("dialog.plan-panel[open]");
  const when = panel.getByRole("button", {
    description: "Change the day or time",
  });
  await expect(when).toHaveText(/morning/i);
  await kim.tap(when);
  const part = (name: string) =>
    panel.getByRole("button", { name, exact: true });
  await expect(part("Morning")).toHaveAttribute("aria-pressed", "true");
  return { kim, panel, when, part };
}

test("Evening is marked and stays, and Done right after it goes back", async ({
  page,
}) => {
  const { kim, panel, when, part } = await openTime(page);
  // The first tap of a new view: see `double-tap.ts`.
  await page.waitForTimeout(700);
  await kim.tap(part("Evening"));
  // Within a second, where the finger found Done before.
  await kim.tap(part("Done"));
  await expect(when).toBeVisible();
  await expect(when).toHaveText(/evening/i);
  const notice = page.getByText("Now in the evening", { exact: true });
  await expect(notice).toBeVisible();
  await kim.tap(page.getByRole("button", { name: "Undo", exact: true }));
  await expect(when).toHaveText(/morning/i);
  await expect(panel).toBeVisible();
});

test.describe("on a slow line", () => {
  // What passes the offline helper is out of the test's reach in Safari's engine.
  test.use({ serviceWorkers: "block" });

  test("the plan says evening before the save is answered", async ({
    page,
  }) => {
    const { kim, when, part } = await openTime(page);
    let answer = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    await page.route("**/*", async (route) => {
      if (route.request().method() === "POST") await answered;
      await route.continue();
    });
    await page.waitForTimeout(700);
    await kim.tap(part("Evening"));
    await expect(part("Evening")).toHaveAttribute("aria-pressed", "true");
    await expect(part("Morning")).toHaveAttribute("aria-pressed", "false");
    // Another thought is one more tap, with nothing to open again.
    await kim.tap(part("Lunch"));
    await expect(part("Lunch")).toHaveAttribute("aria-pressed", "true");
    await kim.tap(part("Done"));
    await expect(when).toHaveText(/lunch/i);
    answer();
    await expect(
      page.getByText("Now around lunch", { exact: true }),
    ).toBeVisible();
    await page.unrouteAll({ behavior: "wait" });
    await page.reload();
    const museum = page.getByRole("button", { name: /Museum/ }).first();
    await expect(museum).toBeInViewport();
    await kim.tap(museum);
    await expect(when).toHaveText(/lunch/i);
  });
});
