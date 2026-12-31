import { expect, test } from "@playwright/test";
import { Newcomer } from "./newcomer";

// The offline helper asks for files itself, out of sight of the test.
test.use({ serviceWorkers: "block" });

test("a page that misses a script opens again by itself", async ({ page }) => {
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
  await new Newcomer(page).tap("Start planning");
  await expect(
    page.getByRole("heading", { name: "This is you" }),
  ).toBeVisible();
});
