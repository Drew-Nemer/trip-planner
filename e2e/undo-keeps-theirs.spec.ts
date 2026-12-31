import { expect, test } from "@playwright/test";
import { Newcomer, nextMonth } from "./newcomer";

test("Undo of a note takes out only their own words", async ({
  page,
  browser,
}) => {
  const fay = new Newcomer(page);
  await fay.startTrip("Bergen");
  await fay.openAddPanel();
  const day = nextMonth().secondWeekday;
  await fay.type(fay.addPanel.getByLabel("A plan"), `dinner ${day} 7pm`);
  await fay.tap(fay.addPanel.getByRole("button", { name: "Add", exact: true }));
  await expect(page.getByText(`Dinner is on ${day} at 7 PM`)).toBeVisible();
  await page.keyboard.press("Escape");

  // The other phone has the same private link.
  const guest = await (await browser.newContext()).newPage();
  const kim = new Newcomer(guest);
  await guest.goto(page.url());

  const noteOf = async (who: Newcomer) => {
    const dinner = who.page.getByRole("button", { name: /Dinner/ }).first();
    // The path rolls to its place first.
    await expect(dinner).toBeInViewport();
    await who.tap(dinner);
    const panel = who.page.locator("dialog.plan-panel[open]");
    await who.tap(panel.getByRole("button", { name: /^Add Note, picture/ }));
    await who.tap(panel.getByRole("button", { name: "Note", exact: true }));
    return { panel, note: panel.getByRole("textbox", { name: "Note" }) };
  };
  const hers = await noteOf(fay);
  const theirs = await noteOf(kim);

  await fay.type(hers.note, "Window table");
  // The panel stays open: a tap after the strip has come would send it away
  // four seconds later, and the other phone takes longer than that.
  await fay.tap(hers.panel.getByRole("button", { name: "Done" }));
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(undo).toBeVisible();

  await kim.type(theirs.note, "Kim has the tickets");
  await kim.tap(theirs.panel.getByRole("button", { name: "Done" }));
  await kim.tap(theirs.panel.getByRole("button", { name: "Close" }));
  await expect(
    guest.getByText(/Both of your notes are kept/).first(),
  ).toBeVisible();

  await fay.tap(undo);
  await expect(page.getByText("Put back", { exact: true })).toBeVisible();

  await page.reload();
  const dinner = page.getByRole("button", { name: /Dinner/ }).first();
  await expect(dinner).toBeInViewport();
  await fay.tap(dinner);
  const panel = page.locator("dialog.plan-panel[open]");
  await expect(panel.getByText("Kim has the tickets")).toBeVisible();
  await expect(panel.getByText("Window table")).toHaveCount(0);
  expect([...fay.faults, ...kim.faults]).toEqual([]);
});

test("Undo of a part of the day leaves the one the other phone chose", async ({
  page,
  browser,
}) => {
  const fay = new Newcomer(page);
  await fay.startTrip("Bergen");
  await fay.openAddPanel();
  const day = nextMonth().secondWeekday;
  await fay.type(fay.addPanel.getByLabel("A plan"), `skating ${day} evening`);
  await fay.tap(fay.addPanel.getByRole("button", { name: "Add", exact: true }));
  await expect(page.getByText(`Skating is on ${day} evening`)).toBeVisible();
  await page.keyboard.press("Escape");

  const guest = await (await browser.newContext()).newPage();
  const kim = new Newcomer(guest);
  await guest.goto(page.url());

  const open = async (who: Newcomer) => {
    const plan = who.page.getByRole("button", { name: /Skating/ }).first();
    // The path rolls to its place first.
    await expect(plan).toBeInViewport();
    await who.tap(plan);
    return who.page.locator("dialog.plan-panel[open]");
  };
  /**
   * Picks a part of the day in the opened plan, and leaves the plan open: a tap
   * after the strip has come would send it away before the other phone is done.
   */
  const choose = async (who: Newcomer, part: string) => {
    const panel = await open(who);
    await who.tap(panel.getByRole("button", { name: new RegExp(`^${day}`) }));
    await who.tap(panel.getByRole("button", { name: part, exact: true }));
    await who.tap(panel.getByRole("button", { name: "Done" }));
    await expect(
      who.page.getByText(`Now around ${part.toLowerCase()}`, { exact: true }),
    ).toBeVisible();
  };
  await choose(fay, "Lunch");
  await choose(kim, "Dinner");

  await fay.tap("Undo");
  await expect(
    page.getByText("Skating has changed since, so it stays as it is now", {
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  const when = (await open(fay)).getByRole("button", {
    name: new RegExp(`^${day}`),
  });
  await expect(when).toContainText(/dinner/i);
  expect([...fay.faults, ...kim.faults]).toEqual([]);
});
