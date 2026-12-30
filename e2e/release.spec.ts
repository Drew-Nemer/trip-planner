import { expect, test } from "@playwright/test";
import { Newcomer } from "./newcomer";

test("a page opens while a new version takes over", async ({
  page,
  context,
  baseURL,
}) => {
  // `https.mjs` plays the releases, and only the iPhone goes through there.
  test.skip(!baseURL?.startsWith("https:"));
  const release = (number: number) =>
    context.addCookies([
      { name: "release", value: String(number), url: baseURL },
    ]);
  const ivy = new Newcomer(page);
  await release(1);
  await ivy.startTrip("Lisbon");
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);

  // Its worker is asked for at once, while the page's files are on their way.
  await page.addInitScript(() => {
    navigator.serviceWorker.getRegistration().then((it) => it?.update());
  });

  for (const newer of [2, 3, 4]) {
    await page.evaluate(async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("assets-")) await caches.delete(name);
      }
    });
    await release(newer);
    await page.goto(page.url());
    // A page that lacks a file can look as it should and answer no tap.
    await ivy.openAddPanel();
  }
});

test.describe(() => {
  // The offline helper asks for files itself, out of sight of the test.
  test.use({ serviceWorkers: "block" });

  test("a page that misses a script opens again by itself", async ({
    page,
  }) => {
    const ivy = new Newcomer(page);
    await ivy.startTrip("Lisbon");
    const script = await page.locator("script#_R_").getAttribute("src");
    let asked = 0;
    await page.route(
      (url) => url.pathname === script,
      (route) => {
        asked += 1;
        return asked === 1 ? route.abort() : route.continue();
      },
    );
    await page.goto(page.url(), { waitUntil: "commit" });
    await expect.poll(() => asked).toBeGreaterThan(1);
    await ivy.openAddPanel();
  });
});
