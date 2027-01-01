import { expect, type Locator, type Page, test } from "@playwright/test";
import { Newcomer, nextMonth } from "./newcomer";

/** Below the days' names, and above the menu at the foot. */
async function isInSight(page: Page, it: Locator) {
  const box = await it.boundingBox();
  const days = await page.locator("a[aria-label*=day]").first().boundingBox();
  const menu = await page.locator("nav.tab-bar:visible").boundingBox();
  if (!box || !days || !menu) return false;
  return box.y >= days.y + days.height && box.y + box.height <= menu.y;
}

test.describe("with every page drawn anew", () => {
  // A page from its saved copy can be from before the dinner, which then comes
  // in behind the menu: what is open doesn't move by itself.
  test.use({ serviceWorkers: "block" });

  /**
   * On a day with nothing but a dinner, its picture and its hour looked out above
   * the menu, and its name lay behind it (TST-11 run 4). Lower down the days
   * beside it, which are empty, lost their "+ Plan" under the days' names.
   */
  for (const width of [390, 402]) {
    test(`an evening's only plan shows its name, ${width} wide`, async ({
      page,
      isMobile,
    }) => {
      test.skip(!isMobile, "On a computer the whole evening is in sight");
      await page.setViewportSize({ width, height: 700 });
      const days = nextMonth();
      const fay = new Newcomer(page);
      await fay.startTrip("Bergen", days.ninth);
      await fay.openAddPanel();
      await fay.type(
        fay.addPanel.getByLabel("A plan"),
        `dinner at the harbor lighthouse ${days.secondWeekday} 8pm to 10pm`,
      );
      await fay.tap(
        fay.addPanel.getByRole("button", { name: "Add", exact: true }),
      );
      await expect(page.getByText(/ is on /)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(fay.addPanel).toBeHidden();
      const [calendar] = page.url().match(/.*\/t\/[^/?]+/) ?? [];

      const name = page.locator("[data-plan]").getByText(/lighthouse/);
      const free = page.locator("[data-column]").getByText("Plan").first();
      const bothInSight = () =>
        expect(async () => {
          expect(await isInSight(page, name)).toBe(true);
          expect(await isInSight(page, free)).toBe(true);
        }).toPass({ timeout: 10_000 });

      // Opened on that day.
      await fay.open(`${calendar}/schedule?days=3&day=${days.second}`);
      await bothInSight();

      // And by coming closer from the whole trip.
      await fay.open(`${calendar}/schedule?days=all&day=${days.second}`);
      await fay.tap("Show fewer days, closer by");
      await bothInSight();
      expect(fay.faults).toEqual([]);
    });
  }
});

/**
 * One copy of the calendar stands in for every day. Opened from it on the
 * eleventh, coming closer led to the first day of the trip.
 */
test("coming closer from a saved copy stays on the day", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "A computer shows the whole trip side by side");
  const days = nextMonth();
  const fay = new Newcomer(page);
  await fay.startTrip("Bergen", days.ninth);
  const [trip] = page.url().match(/.*\/t\/[^/?]+/) ?? [];
  const calendar = `${trip}/schedule`;
  await expect
    .poll(
      () =>
        page.evaluate(
          async (it) => Boolean(await caches.match(it, { ignoreVary: true })),
          calendar,
        ),
      { timeout: 60_000 },
    )
    .toBe(true);

  await fay.open(`${calendar}?days=all&day=${days.second}&saved=1`);
  await expect(page.locator("html[data-kept]")).toBeAttached();
  await fay.tap("Show fewer days, closer by");
  await expect(
    page.getByText(new RegExp(`^Showing 3 days from ${days.secondWeekday}`)),
  ).toBeAttached();
  expect(fay.faults).toEqual([]);
});
