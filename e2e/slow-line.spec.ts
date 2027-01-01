import { expect, type Page, test } from "@playwright/test";
import { Newcomer, nextMonth } from "./newcomer";

// Held back requests are only seen by the test when no worker sends them.
test.use({ serviceWorkers: "block" });

/** From here on what the app saves waits on the way, until it is let go. */
async function slowLine(page: Page) {
  let isHeld = true;
  const waiting: (() => void)[] = [];
  await page.route("**/s/**", async (route) => {
    if (isHeld && route.request().method() === "POST") {
      await new Promise<void>((go) => waiting.push(go));
    }
    await route.fallback();
  });
  return {
    letGo: () => {
      isHeld = false;
      for (const go of waiting.splice(0)) go();
    },
    hold: () => {
      isHeld = true;
    },
  };
}

test("on a slow line she sees what is still being saved, also with the panel closed", async ({
  page,
}) => {
  const fay = new Newcomer(page);
  await fay.startTrip("Bergen");
  await fay.openAddPanel();
  const day = nextMonth().secondWeekday;
  const add = async (words: string) => {
    await fay.type(fay.addPanel.getByLabel("A plan"), words);
    await fay.tap(
      fay.addPanel.getByRole("button", { name: "Add", exact: true }),
    );
  };
  const line = await slowLine(page);

  await add(`dinner ${day} 7pm`);
  const still = (words: string) =>
    page.getByText(`Still saving “${words}”`, { exact: true });
  await expect(still(`dinner ${day} 7pm`)).toBeVisible();
  line.letGo();
  await expect(
    page.getByText(`Dinner is on ${day} at 7 PM`, { exact: true }),
  ).toBeVisible();
  await expect(still(`dinner ${day} 7pm`)).toBeHidden();

  line.hold();
  await add(`lunch ${day} 1pm`);
  await expect(still(`lunch ${day} 1pm`)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(fay.addPanel).toBeHidden();
  await expect(still(`lunch ${day} 1pm`)).toBeVisible();
  line.letGo();
  await expect(
    page.getByText(`Lunch is on ${day} at 1 PM`, { exact: true }),
  ).toBeVisible();
  await expect(still(`lunch ${day} 1pm`)).toBeHidden();
  await fay.tap(page.getByRole("button", { name: "Undo" }));
  await expect(page.getByRole("button", { name: /Lunch/ })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Dinner/ }).first(),
  ).toBeVisible();
  expect(fay.faults).toEqual([]);
});

test("what didn't save with the panel closed says so, and its words are there", async ({
  page,
}) => {
  const fay = new Newcomer(page);
  await fay.startTrip("Bergen");
  await fay.openAddPanel();
  const words = `lunch ${nextMonth().secondWeekday} 1pm`;
  let cut = () => {};
  const isCut = new Promise<void>((go) => {
    cut = go;
  });
  await page.route("**/s/**", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await isCut;
    await route.abort();
  });
  await fay.type(fay.addPanel.getByLabel("A plan"), words);
  await fay.tap(fay.addPanel.getByRole("button", { name: "Add", exact: true }));
  await page.keyboard.press("Escape");
  await expect(
    page.getByText(`Still saving “${words}”`, { exact: true }),
  ).toBeVisible();
  cut();
  await expect(
    page.getByText(
      `“${words}” may not be saved. Look before you add it again.`,
      {
        exact: true,
      },
    ),
  ).toBeVisible();
  await fay.tap("Go on");
  await expect(fay.addPanel.getByLabel("A plan")).toHaveValue(words);
});

test("a panel whose save gets no answer can be used again, and nothing is there twice", async ({
  page,
}) => {
  const fay = new Newcomer(page);
  await fay.startTrip("Bergen");
  await page.goto(page.url().replace(/(\/t\/[^/]+).*/, "$1/packing"));
  await fay.tap(page.getByRole("button", { name: "Add a bag" }).first());
  const panel = page.getByRole("dialog", { name: "Add a bag" });
  const suitcase = panel.getByRole("button", { name: /suitcase/i }).first();

  // The bag arrives, and then the line is silent: neither a no nor an answer.
  let isSilent = true;
  await page.route("**/sw.js", (route) =>
    isSilent ? route.abort() : route.fallback(),
  );
  await page.route("**/s/**", async (route) => {
    if (!isSilent || route.request().method() !== "POST") {
      return route.fallback();
    }
    await route.fetch();
  });
  await fay.tap(suitcase);
  await expect(suitcase).toBeDisabled();
  await expect(
    page.getByText("this may not be saved. Look before").first(),
  ).toBeVisible({ timeout: 40_000 });
  await expect(suitcase).toBeEnabled();

  isSilent = false;
  await fay.tap(suitcase);
  await expect(panel).toBeHidden();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Suitcase/ })).toHaveCount(1);
});
