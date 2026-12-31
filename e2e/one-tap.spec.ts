import { expect, test } from "@playwright/test";
import { Newcomer, nextMonth } from "./newcomer";

/**
 * Behind an opened plan nothing can be hit, so a tap on the menu below it only
 * closed the plan, and it took a second one to get anywhere.
 */
test("one tap on Packing leaves an opened plan and goes there", async ({
  page,
}) => {
  const fay = new Newcomer(page);
  await fay.startTrip("Bergen");
  await fay.openAddPanel();
  const day = nextMonth().secondWeekday;
  await fay.type(fay.addPanel.getByLabel("A plan"), `dinner ${day} 7pm`);
  await fay.tap(fay.addPanel.getByRole("button", { name: "Add", exact: true }));
  await expect(page.getByText(`Dinner is on ${day} at 7 PM`)).toBeVisible();
  await page.keyboard.press("Escape");
  const plan = page.getByRole("button", { name: /Dinner/ }).first();
  const panel = page.locator("dialog.plan-panel[open]");

  /** By where it is, as a finger does: the plan lies over the whole page. */
  const tapOn = async (area: string) => {
    const link = page
      .locator("nav .area-link:visible")
      .filter({ hasText: area });
    const box = await link.boundingBox();
    if (!box) throw new Error(`${area} is not in the menu`);
    // Two taps on one spot in a hurry count as one: see `double-tap.ts`.
    await page.waitForTimeout(700);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };

  await fay.tap(plan);
  await expect(panel).toBeVisible();
  const trip = new URL(page.url()).pathname;
  await tapOn("Packing");
  await page.waitForURL(/\/packing/);
  await expect(panel).toBeHidden();

  // One step back is the day again, with nothing open on it.
  await page.goBack();
  await expect(plan).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(trip);
  await expect(panel).toBeHidden();

  // The area they are in only closes the plan.
  await fay.tap(plan);
  await expect(panel).toBeVisible();
  await tapOn("Trip");
  await expect(panel).toBeHidden();
  expect(new URL(page.url()).pathname).toBe(trip);
  expect(fay.faults).toEqual([]);
});

/**
 * An iPhone's home line pushed the menu up and the panels less so: they lay on
 * its pictures, and only the words looked out.
 */
test("an open panel leaves the menu in sight, and one tap on it leads on", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "On a computer the menu is at the top");
  const fay = new Newcomer(page);
  await fay.startTrip("Bergen");
  await fay.openAddPanel();
  const menu = page.locator("nav.tab-bar:visible");
  const packing = await menu
    .locator(".area-link")
    .filter({ hasText: "Packing" })
    .boundingBox();
  const bar = await menu.boundingBox();
  if (!packing || !bar) throw new Error("There is no menu");
  await expect(async () => {
    const card = await fay.addPanel.locator("> div").first().boundingBox();
    if (!card) throw new Error("The panel is gone");
    expect(card.y + card.height).toBeLessThanOrEqual(bar.y);
  }).toPass({ timeout: 5_000 });

  await page.waitForTimeout(700);
  await page.mouse.click(
    packing.x + packing.width / 2,
    packing.y + packing.height / 2,
  );
  await page.waitForURL(/\/packing/);
  await expect(fay.addPanel).toBeHidden();
  expect(fay.faults).toEqual([]);
});
