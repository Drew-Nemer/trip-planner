import { appendFileSync, readFileSync } from "node:fs";
import { type Page, test } from "@playwright/test";
import { Newcomer } from "./newcomer";

// For one run only: what Safari's engine tells about each file. Never join.
const SEEN = "/tmp/parts.txt";
appendFileSync(SEEN, "");

const look = (page: Page) =>
  page.addInitScript(() => {
    const said: string[] = JSON.parse(sessionStorage.getItem("said") ?? "[]");
    const say = (what: string) => {
      said.push(what);
      sessionStorage.setItem("said", JSON.stringify(said));
    };
    // biome-ignore lint/suspicious/noExplicitAny: Next's own
    const all = window as any;
    say(`== ${location.pathname.replace(/\/s\/[^/]+/, "/s/..")}`);
    addEventListener(
      "error",
      ({ target }) =>
        (target as Element)?.matches?.("script,link") && say("ERROR of a file"),
      true,
    );
    addEventListener("load", () => {
      const parts = [
        ...document.querySelectorAll<HTMLScriptElement & HTMLLinkElement>(
          "script[async][src], link[rel=stylesheet]",
        ),
      ].filter((it) => !(it.src ?? "").startsWith("data:"));
      const words = parts.map((part) => {
        const list = performance.getEntriesByName(
          part.src || part.href,
        ) as PerformanceResourceTiming[];
        const it = list.at(-1);
        return it
          ? `${list.length}:${it.responseStatus}/${it.transferSize > 0 ? "sent" : "0"}/${it.encodedBodySize > 0 ? "body" : "0"}/${it.duration > 0 ? "took" : "0"}`
          : "none";
      });
      const kinds = Map.groupBy(words, (it) => it);
      const waiting = () => all.__next_f?.length ?? "no";
      say(
        `load: waiting ${waiting()}; ${[...kinds].map(([kind, them]) => `${them.length}x ${kind}`).join(", ")}`,
      );
      for (const ms of [0, 50, 500])
        setTimeout(() => say(`+${ms} waiting ${waiting()}`), ms);
    });
  });

for (const serviceWorkers of ["allow", "block"] as const) {
  test.describe(serviceWorkers, () => {
    test.use({ serviceWorkers });
    for (const isMissing of [false, true]) {
      for (let turn = 0; turn < 4; turn++) {
        test(`parts ${serviceWorkers} ${isMissing ? "one missing" : "all there"} ${turn}`, async ({
          page,
        }) => {
          await look(page);
          if (isMissing) {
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
          }
          await page.goto("/", { waitUntil: "commit" });
          await page.waitForTimeout(isMissing ? 8000 : 2500);
          if (!isMissing) {
            await page.reload();
            await page.waitForTimeout(2000);
            const gia = new Newcomer(page);
            await gia.startTrip("Lisbon");
            const trip = page.url();
            await page.goto("/");
            await page.waitForTimeout(2000);
            await page.goto(trip);
            await page.waitForTimeout(2000);
            await page.reload();
            await page.waitForTimeout(2000);
          }
          const [said, opened] = await page.evaluate(() => [
            JSON.parse(sessionStorage.getItem("said") ?? "[]").join("\n  "),
            sessionStorage.getItem("opened-again"),
          ]);
          appendFileSync(
            SEEN,
            `\n### ${serviceWorkers} ${isMissing ? "one missing" : "all there"} ${turn} opened again ${opened}\n  ${said}\n`,
          );
        });
      }
    }
  });
}

test.afterAll(() => {
  // Thrown, so that it stands in the log.
  throw new Error(`PARTS\n${readFileSync(SEEN, "utf8")}`);
});
