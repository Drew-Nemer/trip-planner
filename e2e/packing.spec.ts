import { expect, test } from "@playwright/test";
import { Newcomer } from "./newcomer";

test("a look at what was just packed leaves it packed", async ({ page }) => {
  const eve = new Newcomer(page);
  await page.goto("/");
  await eve.tap("Start planning");
  await eve.type(page.getByLabel("First name"), "Eve");
  await eve.tap("Next");
  await eve.tap("Carry-on");
  await eve.tap("Next");
  await eve.nameTrip("Oslo");
  await eve.tap(page.getByRole("link", { name: /^Packing/ }));
  await expect(page.getByRole("heading", { name: "All bags" })).toBeVisible();
  await eve.openAddPanel();
  await eve.type(eve.addPanel.getByLabel("Things to pack"), "ski jacket");
  await page.keyboard.press("Enter");
  const jacket = page.getByRole("button", { name: /^Ski jacket/ });
  await expect(jacket).toBeVisible();
  await page.keyboard.press("Escape");

  // With one bag there is nothing to ask: a tap on the picture packs it there.
  await eve.tap(jacket);
  await expect(page.getByText("Packed Ski jacket in Carry-on")).toBeVisible();
  await eve.tap("Edit");
  const panel = page.getByRole("dialog", { name: "Edit item" });
  await expect(
    panel.getByRole("combobox", { name: "Bag" }).locator("option:checked"),
  ).toHaveText(/^Carry-on/);
  await eve.tap(panel.getByRole("button", { name: "Save" }));
  await expect(panel).toBeHidden();
  await expect(page.getByText("All packed")).toBeVisible();
  await page.reload();
  await expect(page.getByText("All packed")).toBeVisible();
  expect(eve.faults).toEqual([]);
});
