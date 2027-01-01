import { expect, test } from "@playwright/test";
import { Newcomer, nextMonth } from "./newcomer";

test("a tap in a note goes on behind its words, and the next one where it is", async ({
  page,
}) => {
  const fay = new Newcomer(page);
  await fay.startTrip("Bergen");
  await page.goto(page.url().replace(/(\/t\/[^/?]+).*/, "$1/todos"));
  await fay.type(page.getByLabel("Type a to-do"), "Ask the rental shop");
  await page.keyboard.press("Enter");
  const row = page.getByRole("button", { name: /^Ask the rental shop/ });
  const note = page.getByLabel("Note", { exact: true });
  await fay.tap(row);
  await fay.type(note, "Two pairs of skis");
  await page.keyboard.press("Escape");
  await expect(note).toBeHidden();

  await fay.tap(row);
  // Opened again at once, it is empty for a moment. What is typed into it then
  // is kept beside the words, not behind them.
  await expect(note).toHaveValue("Two pairs of skis");
  await note.click();
  await page.keyboard.type(" and boots");
  await expect(note).toHaveValue("Two pairs of skis and boots");

  await note.click({ position: { x: 14, y: 20 } });
  await page.keyboard.type("Ask for: ");
  await expect(note).toHaveValue("Ask for: Two pairs of skis and boots");
});

test("a plan's note opens with the cursor right behind its last word", async ({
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
  const dinner = page.getByRole("button", { name: /Dinner/ }).first();
  await expect(dinner).toBeInViewport();
  await fay.tap(dinner);
  const panel = page.locator("dialog.plan-panel[open]");
  const note = panel.getByRole("textbox", { name: "Note" });
  await fay.tap(panel.getByRole("button", { name: /^Add Note, picture/ }));
  await fay.tap(panel.getByRole("button", { name: "Note", exact: true }));
  await fay.type(note, "Window table");
  await fay.tap(panel.getByRole("button", { name: "Done" }));

  // Two taps on one spot in a hurry count as one: see `double-tap.ts`.
  await page.waitForTimeout(700);
  await fay.tap("Change the note");
  await expect(note).toBeFocused();
  // On a busy machine the saved words take a moment to come back.
  await expect(note).toHaveValue("Window table");
  await page.keyboard.type(" by the fire");
  await expect(note).toHaveValue("Window table by the fire");
  expect(fay.faults).toEqual([]);
});
