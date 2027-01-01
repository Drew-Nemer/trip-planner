import { expect, test } from "@playwright/test";
import { Newcomer } from "./newcomer";

test("a note typed into a to-do the other phone deleted can come back with it", async ({
  page,
  browser,
}) => {
  const fay = new Newcomer(page);
  await fay.startTrip("Bergen");
  await page.goto(page.url().replace(/(\/t\/[^/]+).*/, "$1/todos"));
  await fay.type(page.getByLabel("Type a to-do"), "Ask the rental shop");
  await page.keyboard.press("Enter");
  const todo = "Ask the rental shop";
  const row = page.getByRole("button", { name: todo, exact: true });
  await fay.tap(row);
  const panel = page.getByRole("dialog", { name: `Change ${todo}` });

  // The other phone has the same private link.
  const guest = await (await browser.newContext()).newPage();
  const kim = new Newcomer(guest);
  await guest.goto(page.url());
  await kim.tap(guest.getByRole("button", { name: todo, exact: true }));
  const theirs = guest.getByRole("dialog", { name: `Change ${todo}` });
  await kim.tap(theirs.getByRole("button", { name: /More/ }));
  await kim.tap(guest.getByRole("menuitem", { name: "Delete" }));
  await expect(guest.getByText("To-do deleted", { exact: true })).toBeVisible();

  await fay.type(panel.getByRole("textbox", { name: "Note" }), "Until 6 PM");
  await fay.tap(panel.getByRole("button", { name: "Close" }));
  const said = page.getByText("That was deleted on another device", {
    exact: true,
  });
  await expect(said).toBeVisible();
  // It goes from the list, and its panel goes with it.
  await expect(panel).toHaveCount(0);
  await page.waitForTimeout(2000);
  await expect(said).toBeVisible();
  await fay.tap(page.getByRole("button", { name: "Bring back" }));
  await expect(said).toBeHidden();
  await fay.tap(row);
  await expect(panel.getByRole("textbox", { name: "Note" })).toHaveValue(
    "Until 6 PM",
  );
});
