import { expect, type Locator, type Page, test } from "@playwright/test";
import { Newcomer } from "./newcomer";

/** Someone new with these bags, on Packing, after adding these things. */
async function packs(page: Page, things: string, bags = ["Carry-on"]) {
  const eve = new Newcomer(page);
  await page.goto("/");
  await eve.tap("Start planning");
  await eve.type(page.getByLabel("First name"), "Eve");
  await eve.tap("Next");
  for (const bag of bags) await eve.tap(bag);
  await eve.tap("Next");
  await eve.nameTrip("Oslo");
  await eve.tap(page.getByRole("link", { name: /^Packing/ }));
  await expect(page.getByRole("heading", { name: "All bags" })).toBeVisible();
  await eve.openAddPanel();
  await eve.type(eve.addPanel.getByLabel("Things to pack"), things);
  await page.keyboard.press("Enter");
  return eve;
}

/** What the strip says. It is also read aloud, with a word before it. */
const notice = (page: Page, words: string) =>
  page.getByText(words, { exact: true });

test("a look at what was just packed leaves it packed", async ({ page }) => {
  const eve = await packs(page, "ski jacket");
  const jacket = page.getByRole("button", { name: /^Ski jacket/ });
  await expect(jacket).toBeVisible();
  await page.keyboard.press("Escape");

  // With one bag there is nothing to ask: a tap on the picture packs it there.
  await eve.tap(jacket);
  await expect(notice(page, "Packed Ski jacket in Carry-on")).toBeVisible();
  await eve.tap("Edit");
  const panel = page.getByRole("dialog", { name: "Edit item" });
  await expect(
    panel.getByRole("button", { name: "In Carry-on" }),
  ).toBeVisible();
  await eve.tap(panel.getByRole("button", { name: "Close" }));
  await expect(panel).toBeHidden();
  await expect(page.getByText("All packed")).toBeVisible();
  await page.reload();
  await expect(page.getByText("All packed")).toBeVisible();
  expect(eve.faults).toEqual([]);
});

test("what was forgotten is asked at the end, and one tap adds it", async ({
  page,
}) => {
  const eve = await packs(page, "ski jacket");
  const jacket = page.getByRole("button", { name: /^Ski jacket/ });
  await expect(jacket).toBeVisible();
  await page.keyboard.press("Escape");
  const last = page.getByRole("region", { name: "Forgot anything?" });
  const two = page.getByRole("heading", { name: "2 left to pack" });
  // Nothing is packed yet, so it is too early to ask.
  await expect(last).toBeHidden();
  await eve.tap(jacket);
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(undo).toBeVisible();
  // It has slid in by then.
  await page.waitForTimeout(500);
  const place = await undo.boundingBox();
  await expect(last).toBeVisible({ timeout: 10_000 });
  // Undo doesn't jump away from the finger, and leaves the question in sight.
  expect(await undo.boundingBox()).toEqual(place);
  await expect(undo).toBeHidden();

  // The next idea must not slide under the finger that adds two in a row.
  const places = last.getByRole("listitem");
  const names = await places.allInnerTexts();
  await places.nth(0).getByRole("button").click();
  await places.nth(1).getByRole("button").click();
  await expect(places.nth(0)).toContainText("Added");
  await expect(places.nth(1)).toContainText("Added");
  expect((await places.allInnerTexts()).slice(2)).toEqual(names.slice(2));
  await expect(two).toBeVisible();

  // Some seconds after the last tap they lie with what is left to pack.
  for (const name of names.slice(0, 2)) {
    await expect(
      page.getByRole("button", { name: `${name.trim()}, still to pack` }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(
      last.getByRole("button", { name: `Add ${name.trim()}`, exact: true }),
    ).toBeHidden();
  }
  await page.reload();
  await expect(two).toBeVisible();
  expect(eve.faults).toEqual([]);
});

/**
 * The question about the first one opens over the second one. The second tap was
 * lost on it and put the question away too.
 */
test("two things tapped in a hurry are asked about, and undone, together", async ({
  page,
}) => {
  const eve = await packs(page, "snorkel, umbrella", ["Carry-on", "Backpack"]);
  const both = page.getByRole("button", { name: /still to pack, no bag yet$/ });
  await expect(both).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(eve.addPanel).toBeHidden();

  await both.first().scrollIntoViewIfNeeded();
  const spots = await both.evaluateAll((things) =>
    things.map((thing) => {
      const { x, y, width } = thing.getBoundingClientRect();
      return { x: x + width / 2, y: y + 30 };
    }),
  );
  // While it is new, a tap in the middle of the question is for what lies below.
  const isInTheWay = page.evaluate(
    () =>
      new Promise<boolean>((tell) => {
        const look = () => {
          const asks = document.querySelector('[aria-label^="Which bag for"]');
          const box = asks?.getBoundingClientRect();
          if (!box || box.top < 0) return requestAnimationFrame(look);
          const x = box.x + box.width / 2;
          const hit = document.elementFromPoint(x, box.y + box.height / 2);
          tell(!hit?.closest("main"));
        };
        look();
      }),
  );
  for (const { x, y } of spots) await page.mouse.click(x, y);
  expect(await isInTheWay).toBe(false);
  const question = page.getByRole("dialog", { name: "Which bag for these 2?" });
  await eve.tap(question.getByRole("button", { name: "Carry-on" }));
  await expect(notice(page, "Packed 2 things in Carry-on")).toBeVisible();
  await expect(both).toHaveCount(0);

  await eve.tap("Undo");
  await expect(notice(page, "Put back")).toBeVisible();
  await expect(both).toHaveCount(2);
  expect(eve.faults).toEqual([]);
});

test("a newer version lets Undo go first, then says so again", async ({
  page,
}) => {
  const eve = await packs(page, "ski jacket");
  const jacket = page.getByRole("button", { name: /^Ski jacket/ });
  await expect(jacket).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(eve.addPanel).toBeHidden();

  await page.evaluate(() => {
    const ask = window.fetch;
    const headers = { "X-App-Version": "newer" };
    window.fetch = async (what, how) =>
      what === "/sw.js" ? new Response(null, { headers }) : ask(what, how);
    window.dispatchEvent(new Event("online"));
  });
  const newer = page.getByText("A newer version is ready");
  await eve.tap(jacket);
  await expect(notice(page, "Packed Ski jacket in Carry-on")).toBeVisible();
  await expect(newer).toBeHidden();
  // On an iPhone a tapped button doesn't get the focus. What it lies in does.
  await page.evaluate(() =>
    addEventListener("mousedown", (tap) => {
      tap.preventDefault();
      const spot = tap.target as HTMLElement;
      spot.closest<HTMLElement>("[tabindex]")?.focus();
    }),
  );
  await eve.tap("Undo");
  await expect(notice(page, "Put back")).toBeVisible();
  await expect(notice(page, "Put back")).toBeHidden();
  await expect(newer).toBeVisible();
  expect(eve.faults).toEqual([]);
});

/** More than one screen of things. */
const MANY =
  "jeans, sweater, black dress, white shirt, pajamas, bras, socks, boots, heels, slippers, beanie, gloves, scarf, belt, hairbrush, shampoo, mascara, lipstick, perfume, sunscreen, toothbrush, floss, razor, passport, phone charger, headphones, camera, umbrella";

/** As on a busy page: what came into sight is told late, all of it at once. */
function reportLate() {
  const Watch = window.IntersectionObserver;
  window.IntersectionObserver = class extends Watch {
    constructor(
      tell: IntersectionObserverCallback,
      options?: IntersectionObserverInit,
    ) {
      let waiting: IntersectionObserverEntry[] = [];
      super((reports, watch) => {
        if (waiting.length === 0) {
          setTimeout(() => {
            const all = waiting;
            waiting = [];
            tell(all, watch);
          }, 400);
        }
        waiting.push(...reports);
      }, options);
    }
  };
}

/** A double tap whose second half finds something else in the same place. */
async function tapTwice(target: Locator) {
  await target.scrollIntoViewIfNeeded();
  await target.evaluate(async (was) => {
    const { x, y, width, height } = was.getBoundingClientRect();
    const at = {
      clientX: x + width / 2,
      clientY: y + height / 2,
      bubbles: true,
      cancelable: true,
    };
    const tap = () => {
      const on = document.elementFromPoint(at.clientX, at.clientY);
      on?.dispatchEvent(new PointerEvent("pointerdown", at));
      on?.dispatchEvent(new PointerEvent("pointerup", at));
      on?.dispatchEvent(new MouseEvent("click", at));
    };
    tap();
    const late = performance.now() + 10_000;
    while (was.isConnected) {
      if (performance.now() > late)
        throw new Error("The first tap did nothing");
      await new Promise(requestAnimationFrame);
    }
    tap();
  });
}

test("back at the top nothing covers the bags", async ({ page }) => {
  await page.addInitScript(reportLate);
  const eve = await packs(page, MANY);
  const camera = page.getByRole("button", { name: /^Camera/ });
  await expect(camera).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(eve.addPanel).toBeHidden();

  await camera.evaluate((thing) =>
    thing.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  const covered = page.locator("[data-head][data-over]");
  await expect(covered).toBeVisible();
  // Leads to the first thing, just where the names begin to stay in sight.
  const far = await page.evaluate(() => window.scrollY);
  await eve.tap("All");
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeLessThan(far);
  await expect(covered).toBeVisible();
  const scrollTo = (top: number) =>
    page.evaluate(
      (to) =>
        new Promise((seen) => {
          window.scrollTo({ top: to, behavior: "instant" });
          requestAnimationFrame(() => requestAnimationFrame(seen));
        }),
      top,
    );
  await scrollTo(0);
  await expect(covered).toHaveCount(0);
  // Away and back before the first of it is reported.
  await scrollTo(far);
  await expect(covered).toBeVisible();
  await scrollTo(0);
  await scrollTo(far);
  await scrollTo(0);
  await expect(covered).toHaveCount(0);
  expect(eve.faults).toEqual([]);
});

test("the group names hide what goes by below before the page hears of it", async ({
  page,
}) => {
  // Quicker than any page is told, as a flick is on a phone.
  await page.addInitScript(() => {
    window.IntersectionObserver = class extends window.IntersectionObserver {
      constructor() {
        super(() => {});
      }
    };
  });
  const eve = await packs(page, MANY);
  const camera = page.getByRole("button", { name: /^Camera/ });
  await expect(camera).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(eve.addPanel).toBeHidden();
  const width = page.viewportSize()?.width ?? 0;
  test.skip(width >= 1024, "A wide page has no finger to flick it.");

  /** How much of the surface shows, from where to where on the screen. */
  const shows = () =>
    page.locator("[data-cover]").evaluate((within) => {
      const all = within.getBoundingClientRect();
      const sheet = within.children[0].getBoundingClientRect();
      const names = document.querySelector("[data-head]");
      return {
        from: Math.max(all.top, sheet.top),
        to: sheet.bottom,
        names: names?.getBoundingClientRect().bottom ?? 0,
      };
    });
  await camera.evaluate((thing) =>
    thing.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  const far = await shows();
  expect(far.from).toBe(0);
  expect(far.to).toBeGreaterThanOrEqual(far.names);
  await page.evaluate(() => window.scrollTo(0, 0));
  // Only its clear edge, a few pixels high.
  const near = await shows();
  expect(near.to - near.from).toBeLessThanOrEqual(3);
  expect(eve.faults).toEqual([]);
});

test("a thing from far down the page can be carried to a bag", async ({
  page,
}) => {
  const eve = await packs(page, MANY);
  const camera = page.getByRole("button", { name: /^Camera/ });
  await expect(camera).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(eve.addPanel).toBeHidden();

  // At once, so that the places below are where things stay. Not with the
  // wheel: a phone in the engine under Safari has none.
  await camera.evaluate((thing) =>
    thing.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  await expect(page.locator("[data-head][data-over]")).toBeVisible();
  const names = await page.locator("[data-head]").boundingBox();
  const from = await camera.boundingBox();
  if (!names || !from) throw new Error("Nothing to carry");
  await page.mouse.move(from.x + from.width / 2, from.y + 30);
  await page.mouse.down();
  // Held over the names of the groups, it brings the bags back by itself.
  const held = { x: names.x + 190, y: names.y + names.height / 2 };
  // In one go: a busy phone draws nothing of a quick hand's way there.
  await page.mouse.move(held.x, held.y);
  await expect(page.locator("[data-in-hand]")).toBeVisible();
  // It goes by frames, and a busy machine draws few of them.
  await expect
    .poll(() => page.evaluate(() => window.scrollY), { timeout: 60_000 })
    .toBe(0);
  const bag = page.getByRole("button", { name: /^Carry-on/ }).first();
  const to = await bag.boundingBox();
  if (!to) throw new Error("No bag in sight");
  await page.mouse.move(to.x + to.width / 2, to.y + 50, { steps: 8 });
  await page.mouse.up();
  await expect(notice(page, "Packed Camera in Carry-on")).toBeVisible();
  expect(eve.faults).toEqual([]);
});

test("a tapped bag shows what is in it, above what is left", async ({
  page,
}) => {
  const eve = await packs(page, "jeans, sweater, boots, gloves");
  const jeans = page.getByRole("button", { name: "Jeans, still to pack" });
  await expect(jeans).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(eve.addPanel).toBeHidden();

  const carryOn = page.getByRole("button", { name: /^Carry-on/ }).first();
  const inIt = page.getByRole("region", { name: "In the carry-on" });
  await expect(inIt).toBeHidden();
  await eve.tap(carryOn);
  await expect(inIt).toContainText("Nothing in it yet.");
  await expect(page).toHaveURL(/tray=/);

  // Two in a row. What is left keeps its place until she stops.
  const boots = page.getByRole("button", { name: /^Boots, / });
  // On the page, not the screen: a click may scroll to what it clicks.
  const place = () =>
    boots.evaluate((thing) => {
      const { x, y } = thing.getBoundingClientRect();
      return [x, y + window.scrollY];
    });
  const before = await place();
  await jeans.click();
  await page.getByRole("button", { name: "Sweater, still to pack" }).click();
  await expect(notice(page, "Packed Sweater in Carry-on")).toBeVisible();
  const clothing = inIt.getByRole("button", { name: /^Clothing, 2 things/ });
  await expect(clothing).toBeVisible();
  expect(await place()).toEqual(before);
  await expect(
    page.getByRole("heading", { name: "2 left to pack" }),
  ).toBeVisible();

  // One group alone, there and below, and a tap in the bag takes it out. Not
  // in the moment after the last tap, which may have been close by.
  await page.waitForTimeout(500);
  await tapTwice(clothing);
  const packedJeans = inIt.getByRole("button", {
    name: "Jeans, packed. Take it out",
  });
  await expect(packedJeans).toBeVisible();
  await expect(inIt).toContainText("A tap takes it out.");
  await expect(page.getByText(/Took /)).toHaveCount(0);
  // Two taps on one spot in a hurry count as one: see `second-tap.ts`.
  await page.waitForTimeout(500);
  await eve.tap(packedJeans);
  await expect(notice(page, "Took Jeans out")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "1 left in Clothing" }),
  ).toBeVisible();
  await expect(jeans).toBeVisible({ timeout: 10_000 });
  await expect(inIt.getByRole("listitem")).toHaveText(["Sweater"]);
  await eve.tap("All");

  // It is still open after a reload, and the phone's own Back closes it.
  await page.reload();
  await expect(clothing.or(inIt.getByText("Clothing"))).toBeVisible();
  await page.goBack();
  await expect(inIt).toBeHidden();
  await expect(carryOn).toBeVisible();
  expect(eve.faults).toEqual([]);
});

test("packing into a tapped bag leaves the page where it is", async ({
  page,
}) => {
  const eve = await packs(page, MANY);
  const jeans = page.getByRole("button", { name: /^Jeans, still to pack/ });
  await expect(jeans).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(eve.addPanel).toBeHidden();
  await eve.tap(page.getByRole("button", { name: /^Carry-on/ }).first());
  await expect(page).toHaveURL(/tray=/);

  // A little further down, as a finger does, with things still in sight.
  await page.evaluate(() => window.scrollTo(0, 120));
  const saved = page.waitForResponse(
    (answer) => answer.request().method() === "POST" && answer.ok(),
  );
  await jeans.click();
  const there = await page.evaluate(() => window.scrollY);
  expect(there).toBeGreaterThan(0);
  await expect(notice(page, "Packed Jeans in Carry-on")).toBeVisible();
  // The page is drawn anew with the answer to what was saved.
  await (await saved).finished();
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.scrollY)).toBe(there);
  expect(eve.faults).toEqual([]);
});
