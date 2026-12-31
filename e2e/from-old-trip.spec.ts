import { expect, type Page, test } from "@playwright/test";
import { Newcomer, nextMonth } from "./newcomer";

/** A day of last month, as a field for a date takes it. */
function lastMonth(date: number) {
  const today = new Date();
  return new Date(
    today.getFullYear(),
    today.getMonth() - 1,
    date,
  ).toLocaleDateString("sv");
}

/**
 * Someone with these things on the list for Oslo, the jeans packed, and that
 * trip long over: its days are moved into last month once the bag is packed.
 * Where they have `been` was planned for its second evening.
 */
async function backFromOslo(page: Page, things: string, been: string[] = []) {
  const ada = new Newcomer(page);
  await page.goto("/");
  await ada.tap("Start planning");
  await ada.type(page.getByLabel("First name"), "Ada");
  await ada.tap("Next");
  await ada.tap("Carry-on");
  await ada.tap("Next");
  await ada.nameTrip("Oslo");
  const day = nextMonth().secondWeekday;
  if (been.length > 0) await ada.openAddPanel();
  for (const [at, place] of been.entries()) {
    const says = `${place} ${day} ${at + 6}pm`;
    await ada.type(ada.addPanel.getByLabel("A plan"), says);
    await ada.tap(
      ada.addPanel.getByRole("button", { name: "Add", exact: true }),
    );
    await expect(
      page.getByText(`${place} is on ${day} at ${at + 6} PM`, { exact: true }),
    ).toBeVisible();
  }
  if (been.length > 0) await page.keyboard.press("Escape");
  await ada.tap(page.getByRole("link", { name: /^Packing/ }));
  await expect(page.getByRole("heading", { name: "All bags" })).toBeVisible();
  await ada.openAddPanel();
  await ada.type(ada.addPanel.getByLabel("Things to pack"), things);
  await page.keyboard.press("Enter");
  const jeans = page.getByRole("button", { name: /^Jeans/ });
  await expect(jeans).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(ada.addPanel).toBeHidden();
  await ada.tap(jeans);
  // Exact: the notice is there a second time, to be read out, with its buttons.
  await expect(
    page.getByText("Packed Jeans in Carry-on", { exact: true }),
  ).toBeVisible();

  await ada.tap(page.getByRole("button", { name: /More of this trip/ }));
  await ada.tap(page.getByRole("menuitem", { name: "Trip settings" }));
  const settings = page.getByRole("dialog", { name: "Trip settings" });
  await settings.getByLabel("From", { exact: true }).fill(lastMonth(10));
  await settings.getByLabel("To", { exact: true }).fill(lastMonth(12));
  await ada.tap(settings.getByRole("button", { name: "Save", exact: true }));
  await expect(settings).toBeHidden();
  await page.goto(page.url().replace(/\/t\/.*/, "/new"));
  return ada;
}

test("a new trip starts with an old one's things, none of them ticked", async ({
  page,
}) => {
  const ada = await backFromOslo(page, "jeans, passport, sunscreen");
  await ada.tap(page.getByRole("button", { name: "Oslo", exact: true }));
  const panel = page.getByRole("dialog", { name: "What comes along?" });
  await expect(
    panel.getByRole("button", { name: "Bring 3 things" }),
  ).toBeVisible();
  await ada.tap(panel.getByRole("button", { name: /^Sunscreen/ }));
  await ada.tap(panel.getByRole("button", { name: "Bring 2 things" }));
  await expect(panel).toBeHidden();

  // The place is filled in, and only the days are left to say.
  await expect(page.getByLabel("Where", { exact: true })).toHaveValue("Oslo");
  await expect(page.getByText("From Oslo")).toBeVisible();
  // On a phone Start stands where the panel's button was, and two taps on one
  // spot in a hurry count as one: see `double-tap.ts`.
  await page.waitForTimeout(700);
  await ada.tap("Start");
  await ada.tap("The month after");
  await ada.tap(nextMonth().first);
  await ada.tap(nextMonth().last);
  await ada.tap("Start");
  await page.waitForURL(/\/t\/[^/]+\/packing/);

  await expect(page.getByText("2 left to pack")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Jeans/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Passport/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Sunscreen/ })).toHaveCount(0);
  expect(ada.faults).toEqual([]);
});

test("a place already typed stays, and the cross drops the old trip", async ({
  page,
}) => {
  const ada = await backFromOslo(page, "jeans");
  const where = page.getByLabel("Where", { exact: true });
  const bring = async () => {
    await ada.tap(page.getByRole("button", { name: "Oslo", exact: true }));
    await ada.tap(page.getByRole("button", { name: "Bring 1 thing" }));
    await expect(page.getByText("From Oslo")).toBeVisible();
  };

  await bring();
  await expect(where).toHaveValue("Oslo");
  await ada.tap("Bring nothing from Oslo");
  await expect(page.getByText("From Oslo")).toBeHidden();
  await expect(where).toHaveValue("");

  await ada.type(where, "Bergen");
  await bring();
  await expect(where).toHaveValue("Bergen");
  await ada.tap("Bring nothing from Oslo");
  await expect(where).toHaveValue("Bergen");
  expect(ada.faults).toEqual([]);
});

test("places come along as ideas, and the new trip says where they are", async ({
  page,
}) => {
  const ada = await backFromOslo(page, "jeans, passport", ["Skating", "Sauna"]);
  const panel = page.getByRole("dialog", { name: "What comes along?" });
  await ada.tap(page.getByRole("button", { name: "Oslo", exact: true }));
  await ada.tap(panel.getByRole("button", { name: "All under Go back to" }));
  await ada.tap(
    panel.getByRole("button", { name: "Bring 2 things, 2 places" }),
  );

  // Changed after all, and closed without the button: the card goes along.
  await ada.tap(page.getByRole("button", { name: /From Oslo/ }));
  await ada.tap(panel.getByRole("button", { name: /^Passport/ }));
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(page.getByText("1 thing, 2 places")).toBeVisible();

  await ada.tap("Pick the days");
  await ada.tap("The month after");
  await ada.tap(nextMonth().first);
  await ada.tap(nextMonth().last);
  await ada.tap("Start");
  await page.waitForURL(/\/t\/[^/]+\/packing/);
  await expect(page.getByText("1 left to pack")).toBeVisible();

  // Exact: the notice is there a second time, to be read out.
  await expect(
    page.getByText("2 places are in Ideas", { exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(700);
  await ada.tap(page.getByRole("button", { name: "Show", exact: true }));
  for (const place of ["Skating", "Sauna"]) {
    await expect(page.getByRole("button", { name: place })).toBeInViewport();
  }
  expect(ada.faults).toEqual([]);
});
