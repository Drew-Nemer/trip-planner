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
  await startPlanning(page);
  await expect(
    page.getByRole("heading", { name: "This is you" }),
  ).toBeVisible();
});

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
