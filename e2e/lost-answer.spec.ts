import { expect, type Page, test } from "@playwright/test";
import { Newcomer, nextMonth } from "./newcomer";

// Answers are only lost for the test when no worker carries them.
test.use({ serviceWorkers: "block" });

/** The next save arrives, and the signal goes before its answer is back. */
async function loseNextAnswer(page: Page) {
  let isLost = false;
  await page.route("**/s/**", async (route) => {
    if (isLost || route.request().method() !== "POST") return route.fallback();
    isLost = true;
    // A trip answers with the page it opens, which isn't fetched for nobody.
    await route.fetch({ maxRedirects: 0 });
    await route.abort("connectionreset");
  });
}

test("a trip and a person whose answer got lost are sent again and stay one", async ({
  page,
}) => {
  const fay = new Newcomer(page);
  await page.goto("/");
  await fay.tap("Start planning");
  await fay.tap("Skip");
  await expect(
    page.getByRole("heading", { name: "What usually comes along?" }),
  ).toBeVisible();
  await fay.tap("Skip");

  const maybe = page.getByText("The signal went, so this may not be saved.");
  const days = nextMonth();
  await fay.type(page.getByLabel("Where", { exact: true }), "Bergen");
  await fay.tap("Start");
  await fay.tap("The month after");
  await fay.tap(days.first);
  await fay.tap(days.last);
  await loseNextAnswer(page);
  await fay.tap("Start");
  await expect(maybe).toBeVisible();
  await fay.tap("Start");
  await page.waitForURL(/\/t\/[^/]+/);

  const [home] = /^.*\/s\/[^/]+/.exec(page.url()) ?? [];
  await page.goto(`${home}`);
  await expect(page.getByRole("link", { name: "Open Bergen" })).toHaveCount(1);

  await page.goto(`${home}/profile`);
  await fay.tap("Add to the household");
  await fay.tap("Person");
  const form = page.getByRole("dialog").filter({ visible: true });
  const name = form.getByLabel("First name");
  await fay.type(name, "Kit");
  await loseNextAnswer(page);
  await name.press("Enter");
  await expect(maybe).toBeVisible();
  await name.press("Enter");
  await expect(form).toBeHidden();
  const kit = page.getByRole("main").getByRole("link", { name: /\bKit\b/ });
  await expect(kit).toHaveCount(1);
  expect(fay.faults).toEqual([]);
});
