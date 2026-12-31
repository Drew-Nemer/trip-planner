import { expect, test } from "@playwright/test";
import { Newcomer } from "./newcomer";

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
