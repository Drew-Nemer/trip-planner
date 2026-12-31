import { expect, test } from "@playwright/test";
import { Newcomer, nextMonth } from "./newcomer";

/** How much of the screen an iPhone's keyboard takes. */
const KEYS = 336;

declare global {
  interface Window {
    /**
     * The fields Safari would have pushed the whole page up for. The keyboard
     * comes up once this is there.
     */
    pushed?: string[];
  }
}

/**
 * No test browser has a keyboard on the screen, so this is one: it covers the
 * page without making it smaller. A field that takes the cursor any other way
 * than with `preventScroll` makes a real iPhone push the page up.
 */
function pretendKeyboard(keys: number) {
  let taken = 0;
  let still = false;
  Object.defineProperty(VisualViewport.prototype, "height", {
    get: () => window.innerHeight - taken,
  });
  const { focus } = HTMLElement.prototype;
  HTMLElement.prototype.focus = function (how) {
    still = Boolean(how?.preventScroll);
    focus.call(this, how);
    still = false;
  };
  const rise = ({ target }: FocusEvent) => {
    if (!window.pushed || !(target instanceof HTMLInputElement)) return;
    if (!still) window.pushed.push(target.labels?.[0]?.innerText ?? "?");
    taken = keys;
    setTimeout(
      () => window.visualViewport?.dispatchEvent(new Event("resize")),
      100,
    );
  };
  window.addEventListener("focus", rise, true);
}

test("Start stays in sight above the keyboard while the place is typed", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "A computer has no keyboard on its screen");
  const fay = new Newcomer(page);
  await page.addInitScript(pretendKeyboard, KEYS);
  await fay.startTrip("Bergen");
  await page.goto(page.url().replace(/\/t\/.*/, "/new"));
  const where = page.getByLabel("Where", { exact: true });
  await page.evaluate(() => {
    window.pushed = [];
  });
  await where.blur();
  await fay.tap(where);
  const start = page.getByRole("button", { name: "Start", exact: true });
  const keysFrom = (page.viewportSize()?.height ?? 0) - KEYS;
  await expect(async () => {
    const line = await where.boundingBox();
    const button = await start.boundingBox();
    if (!line || !button) throw new Error("The line or Start is gone");
    expect(button.y + button.height).toBeLessThan(keysFrom);
    expect(button.y).toBeGreaterThan(line.y + line.height);
  }).toPass({ timeout: 5_000 });
  expect(fay.faults).toEqual([]);
});

test("the line typed in, and Done, stay in sight above the keyboard", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "A computer has no keyboard on its screen");
  const fay = new Newcomer(page);
  await page.addInitScript(pretendKeyboard, KEYS);
  await fay.startTrip("Bergen");
  await fay.openAddPanel();
  const day = nextMonth().secondWeekday;
  await fay.type(fay.addPanel.getByLabel("A plan"), `dinner ${day} 7pm`);
  await fay.tap(fay.addPanel.getByRole("button", { name: "Add", exact: true }));
  await expect(page.getByText(`Dinner is on ${day} at 7 PM`)).toBeVisible();
  await page.keyboard.press("Escape");
  await fay.tap(page.getByRole("button", { name: /Dinner/ }).first());
  await fay.tap(page.getByRole("button", { name: /booking/i }).first());

  const panel = page.locator("dialog.plan-panel[open]");
  const done = panel.getByRole("button", { name: "Done" });
  const keysFrom = page.viewportSize()?.height ?? 0;
  await page.evaluate(() => {
    window.pushed = [];
  });
  await fay.tap(panel.getByRole("button", { name: "More" }));
  for (const line of ["Booking number", "Website", "Phone"]) {
    const field = panel.getByLabel(line, { exact: true });
    await fay.tap(field);
    await expect(field).toBeFocused();
    await expect(async () => {
      const typed = await field.boundingBox();
      const button = await done.boundingBox();
      if (!typed || !button) throw new Error(`${line} or Done is gone`);
      expect(button.y).toBeGreaterThan(0);
      expect(typed.y).toBeGreaterThan(button.y + button.height);
      expect(typed.y + typed.height).toBeLessThan(keysFrom - KEYS);
    }).toPass({ timeout: 5_000 });
  }
  expect(await page.evaluate(() => window.pushed)).toEqual([]);
  expect(fay.faults).toEqual([]);
});

/** Trip settings is a long form: its title and the X rolled away with it. */
test("the X of a long form stays in sight above the keyboard", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "A computer has no keyboard on its screen");
  const fay = new Newcomer(page);
  await page.addInitScript(pretendKeyboard, KEYS);
  await fay.startTrip("Bergen");
  await fay.tap("More of this trip, and other trips");
  await fay.tap(page.getByRole("menuitem", { name: "Trip settings" }));

  const panel = page.getByRole("dialog", { name: "Trip settings" });
  const cross = panel.getByRole("button", { name: "Close", exact: true });
  const save = panel.getByRole("button", { name: "Save", exact: true });
  await expect(cross).toBeInViewport();
  await page.evaluate(() => {
    window.pushed = [];
  });
  for (const line of ["Trip name", "Time to get ready"]) {
    const field = panel.getByLabel(line);
    await fay.tap(field);
    await expect(field).toBeFocused();
    await expect(async () => {
      const typed = await field.boundingBox();
      const top = await cross.boundingBox();
      const foot = await save.boundingBox();
      if (!typed || !top || !foot) throw new Error(`${line} is gone`);
      expect(top.y).toBeGreaterThan(0);
      expect(typed.y).toBeGreaterThan(top.y + top.height);
      expect(typed.y + typed.height).toBeLessThan(foot.y);
    }).toPass({ timeout: 5_000 });
  }
  await fay.tap(cross);
  await expect(panel).toBeHidden();
  expect(await page.evaluate(() => window.pushed)).toEqual([]);
  expect(fay.faults).toEqual([]);
});
