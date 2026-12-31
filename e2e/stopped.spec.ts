import { appendFileSync, readFileSync } from "node:fs";
import { test } from "@playwright/test";
import { Newcomer } from "./newcomer";

// For one run only: who says "Context is stopped", and how often. Never join.
const SEEN = "/tmp/stopped.txt";
appendFileSync(SEEN, "");

for (const serviceWorkers of ["allow", "block"] as const) {
  test.describe(serviceWorkers, () => {
    test.use({ serviceWorkers });
    for (let turn = 0; turn < 40; turn++) {
      test(`${serviceWorkers} ${turn}`, async ({ page }) => {
        let step = "start";
        const note = (what: string) =>
          appendFileSync(SEEN, `${serviceWorkers} ${turn} ${step} ${what}\n`);
        page.on("pageerror", (fault) =>
          note(`FAULT ${fault.name}: ${fault.message} | ${fault.stack}`),
        );
        const gia = new Newcomer(page);
        await gia.startTrip("Lisbon");
        const trip = page.url();
        await page.goto("/");
        step = "second trip";
        await gia.tap("Plan a new trip");
        await gia.nameTrip("Porto");
        await page.goto("/");
        await gia.tap("Back to your trips");
        await page.getByRole("link", { name: "Open Porto" }).waitFor();
        for (let again = 0; again < 8; again++) {
          step = `left after ${again * 120} ms`;
          await page.goto(trip, { waitUntil: "commit" });
          await page.waitForTimeout(again * 120);
          await page.goto("/", { waitUntil: "commit" });
          await page.waitForTimeout(150);
        }
        note("done");
      });
    }
  });
}

test.afterAll(() => {
  const lines = readFileSync(SEEN, "utf8").replace(/\/s\/[\w-]{20,}/g, "/s/..");
  const faults = lines.split("\n").filter((it) => it.includes("FAULT"));
  const kinds = Map.groupBy(faults, (it) =>
    it.replace(/^(\w+) \d+ .*?FAULT /, "$1 ").slice(0, 110),
  );
  // Thrown, so that it stands in the log.
  throw new Error(
    `SUMMARY done ${lines.split(" done\n").length - 1}\n${[...kinds].map(([kind, all]) => `${all.length} x ${kind}\n   first: ${all[0].slice(0, 900)}`).join("\n")}`,
  );
});
