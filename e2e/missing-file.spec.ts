import { expect, type Page, test } from "@playwright/test";

// The offline helper asks for files itself, out of sight of the test.
test.use({ serviceWorkers: "block" });

/** The page came back a moment ago: before it is awake, a tap goes nowhere. */
async function startPlanning(page: Page) {
  const button = page.getByRole("button", {
    name: "Start planning",
    exact: true,
  });
  await expect(async () => {
    const isAwake = await button.evaluate((it) =>
      Object.keys(it).some((key) => key.startsWith("__react")),
    );
    expect(isAwake).toBe(true);
  }).toPass({ timeout: 20_000 });
  await button.click();
}

/** How often a page of this tab opened again by itself. */
const openedAgain = (page: Page) =>
  page.evaluate(
    () => JSON.parse(sessionStorage.getItem("opened-again") ?? "[]").length,
  );

for (const isLate of [false, true]) {
  test(`a page that misses a script opens again by itself${isLate ? ", also when it failed before anybody listened" : ""}`, async ({
    page,
  }) => {
    if (isLate) {
      await page.addInitScript(() => {
        const listen = window.addEventListener.bind(window) as (
          ...how: unknown[]
        ) => void;
        window.addEventListener = (...how: unknown[]) => {
          if (how[0] !== "error") listen(...how);
        };
      });
    }
    // The very first page: Safari doesn't ask twice for a script it has had.
    const start = await (await page.request.get("/")).text();
    const script = /src="([^"]+)" id="_R_"/.exec(start)?.[1];
    let asked = 0;
    await page.route(
      (url) => url.pathname === script,
      (route) => {
        asked += 1;
        return asked === 1 ? route.abort() : route.continue();
      },
    );
    await page.goto("/", { waitUntil: "commit" });
    await expect.poll(() => asked).toBeGreaterThan(1);
    await startPlanning(page);
    await expect(
      page.getByRole("heading", { name: "This is you" }),
    ).toBeVisible();
    // Whole now, so it stays. How often it took is up to the engine: with
    // Safari's, the file is still missing the first time it opens again.
    const times = await openedAgain(page);
    await page.waitForTimeout(3000);
    expect(await openedAgain(page)).toBe(times);
  });
}

test("a page that broke opens again by itself", async ({ page }) => {
  // Next writes the address down as soon as a page is there. When that goes
  // wrong, nothing is left to catch it but Next's own last page.
  await page.addInitScript(() => {
    if (sessionStorage.getItem("broke")) return;
    history.replaceState = () => {
      sessionStorage.setItem("broke", "yes");
      throw new Error("Only this once");
    };
  });
  const broken = page.getByText("This page couldn’t load");
  await page.goto("/", { waitUntil: "commit" });
  await expect(broken).toBeVisible();
  await expect(broken).toBeHidden();
  await startPlanning(page);
  await expect(
    page.getByRole("heading", { name: "This is you" }),
  ).toBeVisible();
});

test("a page stays when the browser won't take its address yet", async ({
  page,
}) => {
  // With every file here already the app starts at once, before anything else.
  await page.goto("/");
  // Safari's own words, for a third of a second.
  await page.addInitScript(() => {
    const address = { refused: 0, taken: 0, since: 0 };
    Object.assign(window, { address });
    for (const way of ["pushState", "replaceState"] as const) {
      const plain = History.prototype[way];
      History.prototype[way] = function (...what) {
        address.since ||= performance.now();
        if (performance.now() - address.since > 300) {
          address.taken += 1;
          return plain.apply(this, what);
        }
        address.refused += 1;
        throw new DOMException(
          "Attempt to use History API from a document that isn't fully active",
          "SecurityError",
        );
      };
    }
  });
  await page.goto("/", { waitUntil: "commit" });
  const address = () =>
    page.evaluate(
      () =>
        (window as unknown as { address: { refused: number; taken: number } })
          .address,
    );
  await expect.poll(async () => (await address()).taken).toBeGreaterThan(0);
  expect((await address()).refused).toBeGreaterThan(0);
  await expect(page.getByText("This page couldn’t load")).toBeHidden();
  expect(await openedAgain(page)).toBe(0);
  await startPlanning(page);
  await expect(
    page.getByRole("heading", { name: "This is you" }),
  ).toBeVisible();
});
