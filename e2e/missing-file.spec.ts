import { expect, test } from "@playwright/test";
import { Newcomer } from "./newcomer";

// The offline helper asks for files itself, out of sight of the test.
test.use({ serviceWorkers: "block" });

test("a page that misses a script opens again by itself", async ({ page }) => {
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
