import { expect, test } from "@playwright/test";
import { Newcomer, nextMonth } from "./newcomer";

test("from nothing to a trip that is planned, dressed, packed and shared", async ({
  page,
  browser,
}) => {
  // The phone's own sheet for sending something, which a test can't press.
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "share", {
      value: async ({ url }: ShareData) => {
        document.documentElement.dataset.sent = url;
      },
    });
  });
  const ann = new Newcomer(page);
  const days = nextMonth();

  await test.step("a few questions, then the trip", async () => {
    await page.goto("/");
    await ann.tap("Start planning");
    await ann.type(page.getByLabel("First name"), "Ann");
    await ann.tap("Next");
    await ann.tap("Carry-on");
    await ann.tap("Next");
    await ann.nameTrip("Stowe, Vermont");
    expect(ann.taps, "taps from the start page to a trip").toBeLessThanOrEqual(
      11,
    );
    await expect(
      page.getByRole("heading", { name: "Where does it start?" }),
    ).toBeVisible();
  });

  await test.step("a plan, typed the way one says it", async () => {
    ann.taps = 0;
    await ann.openAddPanel();
    await ann.type(
      ann.addPanel.getByLabel("A plan"),
      `dinner ${days.secondWeekday} 7pm`,
    );
    await ann.tap(
      ann.addPanel.getByRole("button", { name: "Add", exact: true }),
    );
    await expect(
      page.getByText(`Dinner is on ${days.secondWeekday} at 7 PM`),
    ).toBeVisible();
    expect(ann.taps, "taps for the first plan").toBeLessThanOrEqual(2);
    await page.keyboard.press("Escape");
  });

  await test.step("something to wear for it", async () => {
    await ann.tap(page.getByRole("link", { name: /^Outfits/ }));
    await ann.tap("Choose what Ann wears for Dinner");
    await ann.tap("Add an item");
    await ann.type(
      page.getByRole("textbox", { name: /^Add an item/ }),
      "black dress, tights and ankle boots",
    );
    await ann.tap(
      page
        .getByRole("dialog")
        .getByRole("button", { name: "Add", exact: true }),
    );
    await expect(
      page.getByRole("link", { name: /^Packing.*3 to pack/ }),
    ).toBeVisible();
  });

  await test.step("the packing list, several things at once", async () => {
    await ann.tap(page.getByRole("link", { name: /^Packing/ }));
    await expect(
      page.getByRole("button", { name: /^Black dress/ }),
    ).toBeVisible();
    await ann.openAddPanel();
    await ann.type(
      ann.addPanel.getByLabel("Things to pack"),
      "toothbrush, 3 sweaters",
    );
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("button", { name: /^Toothbrush/ }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^Sweaters/ })).toBeVisible();
    await page.keyboard.press("Escape");
  });

  await test.step("an invite, opened by the one who is coming along", async () => {
    await ann.tap(page.getByRole("button", { name: /More of this trip/ }));
    await ann.tap(page.getByRole("menuitem", { name: "Invite someone" }));
    await ann.tap(
      page.getByText("Add", { exact: true }).filter({ visible: true }),
    );
    await ann.type(page.getByLabel("Their first name"), "Ben");
    await ann.tap("Send Ben the link");
    await expect(page.locator("html")).toHaveAttribute("data-sent", /^http/);
    const link = await page.locator("html").getAttribute("data-sent");

    const guest = await (await browser.newContext()).newPage();
    const ben = new Newcomer(guest);
    await guest.goto(link ?? "");
    await expect(guest.getByText("Ann wants you along")).toBeVisible();
    await expect(guest.getByText("I’m Ben")).toBeVisible();
    await ben.tap("Open the trip");
    await expect(
      guest.getByRole("button", { name: /Dinner/ }).first(),
    ).toBeVisible();
    expect([...ann.faults, ...ben.faults]).toEqual([]);
  });
});

test("closing the app in the middle of a sentence loses nothing", async ({
  page,
  context,
}) => {
  const cat = new Newcomer(page);
  await cat.startTrip("Paris");
  await cat.openAddPanel();
  await cat.type(cat.addPanel.getByLabel("A plan"), "louvre");
  await page.close();

  const again = new Newcomer(await context.newPage());
  await again.page.goto("/");
  await again.tap("Back to your trips");
  await again.tap("Open Paris");
  await again.tap("Go on");
  await expect(again.addPanel.getByLabel("A plan")).toHaveValue("louvre");
  expect([...cat.faults, ...again.faults]).toEqual([]);
});

test("clothes go on with the keyboard's own Enter too", async ({ page }) => {
  const dee = new Newcomer(page);
  await dee.startTrip("Rome");
  await dee.openAddPanel();
  await dee.type(
    dee.addPanel.getByLabel("A plan"),
    `dinner ${nextMonth().secondWeekday} 7pm`,
  );
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Dinner is on/)).toBeVisible();
  await page.keyboard.press("Escape");
  await dee.tap(page.getByRole("link", { name: /^Outfits/ }));
  await dee.tap(
    page.getByRole("button", { name: /^Choose what .* for Dinner$/ }),
  );
  await dee.tap("Add an item");
  await dee.type(
    page.getByRole("textbox", { name: /^Add an item/ }),
    "blue jeans",
  );
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("link", { name: /^Packing.*1 to pack/ }),
  ).toBeVisible();
  expect(dee.faults).toEqual([]);
});

test("a little picture at the bottom of the path opens its plan", async ({
  page,
}) => {
  const eve = new Newcomer(page);
  await eve.startTrip("Oslo");
  await eve.openAddPanel();
  const { secondWeekday } = nextMonth();
  for (const plan of ["museum", "dinner"]) {
    await eve.type(
      eve.addPanel.getByLabel("A plan"),
      `${plan} ${secondWeekday} ${plan === "museum" ? "2pm" : "7pm"}`,
    );
    await page.keyboard.press("Enter");
    await expect(
      page.getByText(new RegExp(`^${plan} is on`, "i")),
    ).toBeVisible();
  }
  await page.keyboard.press("Escape");
  await page.goto(
    `${new URL(page.url()).pathname.match(/.*\/t\/[^/]+/)}/board?days=all`,
  );
  await eve.tap(page.getByRole("button", { name: /^Dinner, .*7 PM$/ }));
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: "Dinner" }),
  ).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(eve.faults).toEqual([]);
});

test("a day on a phone starts with its first plans and slides to the last", async ({
  page,
}) => {
  test.skip(page.viewportSize()?.width !== 390, "Only a phone has this row");
  const kim = new Newcomer(page);
  await kim.startTrip("Bergen");
  await kim.openAddPanel();
  const { second, secondWeekday } = nextMonth();
  for (const plan of [
    "breakfast 9am",
    "lunch 12pm",
    "museum 2pm",
    "dinner 7pm",
  ]) {
    const [name, time] = plan.split(" ");
    await kim.type(
      kim.addPanel.getByLabel("A plan"),
      `${name} ${secondWeekday} ${time}`,
    );
    await page.keyboard.press("Enter");
    await expect(
      page.getByText(new RegExp(`^${name} is on`, "i")),
    ).toBeVisible();
  }
  await page.keyboard.press("Escape");
  await page.goto(
    `${new URL(page.url()).pathname.match(/.*\/t\/[^/]+/)}/board?days=1&day=${second}`,
  );
  const row = page.getByRole("region", { name: `${secondWeekday}’s plans` });
  const plans = row.getByRole("listitem");
  await expect(plans).toHaveCount(4);
  // Until the page is awake the row stands still, and a slide would be lost.
  await expect(row.locator("[data-slides]")).toBeVisible();
  /** Which of them can be seen from one side to the other. */
  const seen = async () => {
    const card = await row.boundingBox();
    const boxes = await Promise.all(
      (await plans.all()).map((plan) => plan.boundingBox()),
    );
    return boxes.flatMap((box, index) =>
      box && card && box.x >= card.x && box.x + box.width <= card.x + card.width
        ? [index]
        : [],
    );
  };
  const slideTo = (index: number) =>
    plans.first().evaluate((plan, by) => {
      plan.closest("ul")?.parentElement?.scrollTo({
        left: by * plan.getBoundingClientRect().width,
      });
    }, index);
  for (const [index, name, all] of [
    [0, "Breakfast", [0, 1, 2]],
    [1, "Lunch", [0, 1, 2]],
    [3, "Dinner", [1, 2, 3]],
  ] as const) {
    await slideTo(index);
    await expect(page.getByRole("heading", { name })).toBeVisible();
    await expect.poll(seen).toEqual(all);
  }
  expect(kim.faults).toEqual([]);
});

test("planning a second trip keeps the first", async ({ page }) => {
  const gia = new Newcomer(page);
  await gia.startTrip("Lisbon");
  await page.goto("/");
  await gia.tap("Plan a new trip");
  await gia.nameTrip("Porto");
  await page.goto("/");
  await gia.tap("Back to your trips");
  await expect(page.getByRole("link", { name: "Open Lisbon" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open Porto" })).toBeVisible();
  expect(gia.faults).toEqual([]);
});

test("an invite waits for the name of whoever sends it", async ({ page }) => {
  const hal = new Newcomer(page);
  await hal.startTrip("Oslo");
  await hal.tap(page.getByRole("button", { name: /More of this trip/ }));
  await hal.tap(page.getByRole("menuitem", { name: "Invite someone" }));
  await hal.tap(page.getByRole("button", { name: /the (link|invite)$/ }));
  await expect(page.getByText(/^Type your first name/)).toBeVisible();
  await expect(page.getByLabel("Your first name")).toBeFocused();
  expect(hal.faults).toEqual([]);
});
