import { expect, type Page, test } from "@playwright/test";
import { Newcomer, nextMonth } from "./newcomer";

/** The path takes a moment to put everything in its place. */
async function openDinner(page: Page, fay: Newcomer) {
  const dinner = page.getByRole("button", { name: /Dinner/ }).first();
  await expect(dinner).toBeInViewport();
  await fay.tap(dinner);
}

/** A dinner, opened where its booking number is typed. */
async function typeNumber(page: Page) {
  const fay = new Newcomer(page);
  await fay.startTrip("Bergen");
  await fay.openAddPanel();
  const day = nextMonth().secondWeekday;
  await fay.type(fay.addPanel.getByLabel("A plan"), `dinner ${day} 7pm`);
  await fay.tap(fay.addPanel.getByRole("button", { name: "Add", exact: true }));
  await expect(page.getByText(`Dinner is on ${day} at 7 PM`)).toBeVisible();
  await page.keyboard.press("Escape");
  await openDinner(page, fay);
  await fay.tap(page.getByRole("button", { name: /booking/i }).first());
  const panel = page.locator("dialog.plan-panel[open]");
  const number = panel.getByLabel("Booking number", { exact: true });
  await fay.type(number, "RSV902");
  // Two taps on one spot in a hurry count as one: see `double-tap.ts`.
  await page.waitForTimeout(700);
  return {
    fay,
    panel,
    number,
    done: panel.getByRole("button", { name: "Done" }),
    /** On the front of the plan, once it is there. */
    booked: panel.getByRole("button", { name: /RSV902/ }),
    kept: page.getByText("Not saved yet, but kept", { exact: true }),
    /** Says that the number has arrived. */
    changed: page.getByText(/^Changed the booking/),
  };
}

/** Every save takes this long to be answered. */
const SLOW_MS = 2500;

test.describe("on a slow line", () => {
  // What passes the offline helper is out of the test's reach in Safari's engine.
  test.use({ serviceWorkers: "block" });

  test("Done goes back at once on a slow line, and a second tap opens nothing", async ({
    page,
  }) => {
    const { fay, panel, done, booked, changed } = await typeNumber(page);
    await page.route("**/*", async (route) => {
      if (route.request().method() === "POST") {
        await new Promise((resolve) => setTimeout(resolve, SLOW_MS));
      }
      await route.continue();
    });
    const box = await done.boundingBox();
    if (!box) throw new Error("There is no Done");
    const [x, y] = [box.x + box.width - 20, box.y + box.height / 2];
    await page.mouse.click(x, y);
    await expect(booked).toBeVisible({ timeout: 1000 });
    await page.waitForTimeout(650);
    await page.mouse.click(x, y);
    await expect(panel.getByRole("menu")).toHaveCount(0);

    // Not before: until it is saved, the page would only offer to go on with it.
    await expect(changed).toBeVisible();
    await page.unrouteAll({ behavior: "wait" });
    await page.reload();
    await openDinner(page, fay);
    await expect(booked).toBeVisible();
  });

  test("a change that finds no signal is kept, also while the one before is still on its way", async ({
    page,
    context,
  }) => {
    const { fay, panel, number, kept } = await typeNumber(page);
    let answer = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    await page.route("**/*", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      const response = await route.fetch();
      await answered;
      await route.fulfill({ response });
    });
    const sent = page.waitForRequest((request) => request.method() === "POST");
    await number.blur();
    await sent;

    await context.setOffline(true);
    await number.fill("RSV903");
    await number.blur();
    await page.waitForTimeout(700);
    // Beside the panel.
    await page.mouse.click(5, 5);
    await expect(panel).toBeHidden({ timeout: 2000 });
    await expect(kept).toBeVisible();

    await context.setOffline(false);
    await fay.tap("Go on");
    const words = panel.getByRole("button", { name: /but kept: RSV903/ });
    await expect(words).toBeVisible();
    // They stay in sight when the first number turns out to be saved.
    answer();
    await expect(panel.getByRole("button", { name: /^Copy/ })).toBeVisible();
    await page.unrouteAll({ behavior: "wait" });
    await fay.tap(words);
    await expect(number).toHaveValue("RSV903");
  });
});

test("without a signal Done still goes back, and the number is kept", async ({
  page,
  context,
}) => {
  const { fay, panel, number, done, booked, kept, changed } =
    await typeNumber(page);
  await context.setOffline(true);
  await fay.tap(done);
  await expect(done).toBeHidden({ timeout: 1000 });
  await expect(kept).toBeVisible();

  await context.setOffline(false);
  await fay.tap("Go on");
  await expect(number).toHaveValue("RSV902");
  await page.waitForTimeout(700);
  await fay.tap(done);
  await expect(panel).toBeHidden();
  await expect(changed).toBeVisible();
  await page.reload();
  await openDinner(page, fay);
  await expect(panel).toBeVisible();
  await expect(booked).toBeVisible();
});

test("without a signal the plan still closes, and the number is kept", async ({
  page,
  context,
}) => {
  const { fay, panel, number, kept } = await typeNumber(page);
  await context.setOffline(true);
  await number.fill("RSV903");
  await number.blur();
  await page.waitForTimeout(700);
  // Beside the panel.
  await page.mouse.click(5, 5);
  await expect(panel).toBeHidden({ timeout: 2000 });
  await expect(kept).toBeVisible();

  await context.setOffline(false);
  await fay.tap("Go on");
  await expect(number).toHaveValue("RSV903");
});
