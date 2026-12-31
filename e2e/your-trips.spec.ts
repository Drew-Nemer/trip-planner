import { expect, test } from "@playwright/test";
import { Newcomer } from "./newcomer";

/**
 * On an iPhone the people on "Your trips" stood left of their own shadows by a
 * quarter of the screen (TST-11 run 5). Safari made what holds them 300 wide,
 * which is how wide a drawing is that has no width of its own. The Map and
 * Outfits hold people the same way, by the drawing all screens share.
 */
for (const width of [390, 402]) {
  test(`people stand on their shadows, ${width} wide`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "The width of a phone");
    await page.setViewportSize({ width, height: 700 });
    const fay = new Newcomer(page);
    await fay.startTrip("Bergen");
    const [trips] = page.url().match(/.*\/s\/[^/?]+/) ?? [];
    await page.goto(`${trips}`);

    const shadow = page.locator("[class*=shadow]").first();
    const person = shadow.locator("..").locator("svg").first();
    await expect(person).toBeVisible();
    const middle = async (it: typeof person) => {
      const box = await it.boundingBox();
      return box ? box.x + box.width / 2 : Number.NaN;
    };
    const beside = Math.abs((await middle(person)) - (await middle(shadow)));
    expect(beside).toBeLessThan(10);
    // Beside the words, at the right.
    expect(await middle(person)).toBeGreaterThan(width * 0.75);
    expect(fay.faults).toEqual([]);
  });
}
