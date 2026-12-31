import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "@playwright/test";
import { Newcomer } from "./newcomer";

// For one run only: opens the app from its icon many times while the start
// page and Packing both answer too late, and throws its report.
test.skip(({ baseURL }) => !baseURL?.startsWith("https:"));
test.use({ trace: "off" });

const MANY = Number(process.env.MANY ?? 45);
const RELOADS = Number(process.env.RELOADS ?? 600);

for (const lane of [1, 2, 3]) {
  test(`opened from the icon many times, ${lane}`, async ({
    playwright,
    browserName,
    baseURL,
    userAgent,
    viewport,
  }) => {
    test.setTimeout(1_200_000);
    const base = mkdtempSync(join(tmpdir(), `reopen-${lane}-`));
    let folder = base;
    const start = async () => {
      const context = await playwright[browserName].launchPersistentContext(
        folder,
        {
          baseURL,
          userAgent,
          viewport,
          isMobile: true,
          hasTouch: true,
          ignoreHTTPSErrors: true,
          locale: "en-US",
          timezoneId: "America/New_York",
          args:
            browserName === "chromium" ? ["--ignore-certificate-errors"] : [],
        },
      );
      await context.addInitScript(() => {
        Object.defineProperty(navigator, "standalone", { value: true });
      });
      return context;
    };
    let context = await start();
    let page = context.pages()[0] ?? (await context.newPage());
    await new Newcomer(page).startTrip("Lisbon");
    const trip = new URL(page.url()).pathname.split("/").slice(0, 5).join("/");
    const home = trip.split("/t/")[0];
    await page.goto(home);
    await page.waitForTimeout(3000);
    await page.goto(`${trip}/packing`);
    await page.waitForTimeout(45_000);
    const kept = await page.evaluate(async () => {
      const count = async (name: string) =>
        (await (await caches.open(name)).keys()).length;
      return [await count("pages-v1"), await count("assets-v1")];
    });
    const report: string[] = [`kept ${kept}`];
    // The third one stays open, and only loads the phone's copy over and over.
    if (lane === 3) {
      let broken = 0;
      const said: string[] = [];
      page.on("pageerror", (it) =>
        said.push(`${it.name}: ${it.message}`.slice(0, 160)),
      );
      for (let turn = 0; turn < RELOADS; turn += 1) {
        await page
          .evaluate(() => {
            sessionStorage.removeItem("opened-again");
            navigator.serviceWorker.controller?.postMessage({ type: "slow" });
            location.reload();
          })
          .catch(() => {});
        await page.waitForTimeout(1100);
        const id = await page
          .evaluate(() => document.documentElement.id)
          .catch(() => "?");
        if (id) broken += 1;
      }
      const [refused, words] = await page.evaluate(() => [
        localStorage.getItem("refused"),
        localStorage.getItem("what-broke"),
      ]);
      await context.close();
      const times = new Map<string, number>();
      for (const it of said) times.set(it, (times.get(it) ?? 0) + 1);
      throw new Error(
        `REPORT reloads ${RELOADS} broken ${broken} refused ${refused?.split("refused").length ?? 1}-1\n${refused?.replaceAll(" | ", "\n").slice(0, 12_000)}\nwords ${words}\n${JSON.stringify([...times]).slice(0, 4000)}`,
      );
    }
    await context.close();
    const count = { stepped: 0, refused: 0, broken: 0, healed: 0, faults: 0 };
    for (let turn = 0; turn < MANY; turn += 1) {
      folder = `${base}-turn`;
      rmSync(folder, { recursive: true, force: true });
      cpSync(base, folder, { recursive: true });
      context = await start();
      page = context.pages()[0] ?? (await context.newPage());
      const went: string[] = [];
      const at = Date.now();
      const since = () => `+${Date.now() - at}`;
      page.on("console", (it) => {
        if (it.type() === "error")
          went.push(`${since()} said ${it.text().slice(0, 400)}`);
      });
      page.on("pageerror", (it) =>
        went.push(
          `${since()} thrown ${it.name}: ${it.message.slice(0, 200)} ${it.stack?.slice(0, 500)}`,
        ),
      );
      let loads = 0;
      page.on("request", (it) => {
        if (!it.isNavigationRequest()) return;
        loads += 1;
        went.push(
          `${since()} to ${new URL(it.url()).pathname.slice(-12).replace(/.*\//, "")}`,
        );
      });
      await page.goto(home, { waitUntil: "commit" }).catch(() => {});
      await page.waitForTimeout(5200);
      const seen = await page
        .evaluate(() => ({
          id: document.documentElement.id,
          at: location.pathname.slice(-8),
          text: document.body.innerText.replace(/\s+/g, " ").slice(0, 60),
          again: sessionStorage.getItem("opened-again"),
          words: localStorage.getItem("what-broke"),
          refused: localStorage.getItem("refused"),
        }))
        .catch((fault) => ({
          id: "?",
          at: "",
          text: `${fault}`.slice(0, 200),
          again: null,
          words: null,
          refused: null,
        }));
      if (loads > 1) count.stepped += 1;
      if (seen.refused) count.refused += 1;
      const isBroken = seen.id !== "" || /couldn|didn.t work/.test(seen.text);
      if (isBroken) count.broken += 1;
      if (seen.again || seen.words) count.healed += 1;
      const faults = went.filter((it) => !/^\+\d+ to /.test(it));
      if (faults.length) count.faults += 1;
      if (turn < 2 || isBroken || seen.again || seen.words || seen.refused)
        report.push(`${turn} ${JSON.stringify(seen)} ${went.join(" | ")}`);
      await context.close();
    }
    throw new Error(
      `REPORT ${JSON.stringify(count)} of ${MANY}\n${report.join("\n").slice(0, 30_000)}`,
    );
  });
}
