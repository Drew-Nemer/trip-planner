import { expect, test } from "@playwright/test";
import { Newcomer } from "./newcomer";

// `https.mjs` plays the releases, and only the iPhone goes through there.
test.skip(({ baseURL }) => !baseURL?.startsWith("https:"));

test("a page opens while a new version takes over", async ({
  page,
  context,
  baseURL,
}) => {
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
