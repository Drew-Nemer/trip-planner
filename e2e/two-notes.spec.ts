import { expect, test } from "@playwright/test";
import { Newcomer, nextMonth } from "./newcomer";

test("two people write in one plan's note, and both notes stay", async ({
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

  const openDinner = async (who: Newcomer) => {
    const dinner = who.page.getByRole("button", { name: /Dinner/ }).first();
    // The path takes a moment to put everything in its place. A tap before that
    // makes the walk scroll by itself, past the plan.
    await expect(dinner).toBeInViewport();
    await who.tap(dinner);
  };
  const noteOf = async (who: Newcomer) => {
    await openDinner(who);
    const panel = who.page.locator("dialog.plan-panel[open]");
    await who.tap(panel.getByRole("button", { name: /^Add Note, picture/ }));
    await who.tap(panel.getByRole("button", { name: "Note", exact: true }));
    return { panel, note: panel.getByRole("textbox", { name: "Note" }) };
  };
  const hers = await noteOf(fay);
  const theirs = await noteOf(kim);

  await kim.type(theirs.note, "Kim has the tickets");
  await kim.tap(theirs.panel.getByRole("button", { name: "Done" }));
  await kim.tap(theirs.panel.getByRole("button", { name: "Close" }));
  await expect(
    guest.getByText(/^Changed the note of Dinner/).first(),
  ).toBeVisible();

  // Hers was opened before that, and still shows an empty note.
  await fay.type(hers.note, "Window table");
  await expect(hers.note).toHaveValue("Window table");
  await fay.tap(hers.panel.getByRole("button", { name: "Done" }));
  await fay.tap(hers.panel.getByRole("button", { name: "Close" }));
  await expect(
    page.getByText(/^Changed the note of Dinner. Both of your notes are kept/),
  ).toBeVisible();

  await page.reload();
  await openDinner(fay);
  const panel = page.locator("dialog.plan-panel[open]");
  await expect(panel.getByText("Kim has the tickets")).toBeVisible();
  await expect(panel.getByText("Window table")).toBeVisible();
  expect([...fay.faults, ...kim.faults]).toEqual([]);
});
