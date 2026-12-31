import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "@playwright/test";
import { Newcomer } from "./newcomer";

test.skip(({ baseURL }) => !baseURL?.startsWith("https:"));
test.use({ trace: "off" });

const MANY = Number(process.env.MANY ?? 45);

for (const lane of [1, 2]) {
  test(`opened from the icon many times, ${lane}`, async ({
    playwright,
    browserName,
    baseURL,
    userAgent,
    viewport,
  }) => {
    test.setTimeout(600_000);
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
        const log: string[] = [];
        Object.assign(window, { log });
        addEventListener(
          "error",
          (event) => {
            const { src, href } = event.target as HTMLScriptElement &
              HTMLLinkElement;
            log.push(
              `${Math.round(performance.now())} ${src || href || event.message}`,
            );
          },
          true,
        );
        addEventListener("unhandledrejection", ({ reason }) =>
          log.push(`rejected ${reason}`),
        );
        const plain = console.error;
        console.error = (...said) => {
          log.push(
            `${Math.round(performance.now())} said ${said.map((it) => `${it} ${it?.cause ?? ""}`).join(" ")}`,
          );
          plain(...said);
        };
      });
      return context;
    };
    let context = await start();
    let page = context.pages()[0] ?? (await context.newPage());
    await new Newcomer(page).startTrip("Lisbon");
    const trip = new URL(page.url()).pathname.split("/").slice(0, 5).join("/");
    const home = trip.split("/t/")[0];
    await page.goto(`${trip}/packing`);
    const kept = () =>
      page.evaluate(async () => {
        const count = async (name: string) =>
          (await (await caches.open(name)).keys()).length;
        return [await count("pages-v1"), await count("assets-v1")];
      });
    const builds = () =>
      page.evaluate(async () => {
        const cache = await caches.open("pages-v1");
        const all: Record<string, string> = {};
        for (const { url } of await cache.keys()) {
          const html = await (await cache.match(url))?.text();
          const id = /data-dpl-id="dpl_(\d+)"/.exec(html ?? "")?.[1];
          if (id) all[new URL(url).pathname.slice(-12)] = id;
        }
        return all;
      });
    const release = (value: string) =>
      context.addCookies([
        {
          name: "release",
          value,
          url: baseURL as string,
          expires: Date.now() / 1000 + 9999,
        },
      ]);
    await page.waitForTimeout(35_000);
    const report: string[] = [`kept ${await kept()}`];
    report.push(JSON.stringify(await builds()));
    await release("2");
    await page.evaluate(
      (open) =>
        navigator.serviceWorker.controller?.postMessage({
          type: "keep",
          open,
          pages: [],
          when: "saved",
        }),
      `${trip}/packing`,
    );
    await page.waitForTimeout(6000);
    report.push(`then ${JSON.stringify(await builds())}`);
    await release("3");
    await context.close();
    const count = { broken: 0, healed: 0, faults: 0 };
    for (let turn = 0; turn < MANY; turn += 1) {
      folder = `${base}-turn`;
      rmSync(folder, { recursive: true, force: true });
      cpSync(base, folder, { recursive: true });
      context = await start();
      page = context.pages()[0] ?? (await context.newPage());
      const went: string[] = [];
      const at = Date.now();
      page.on("console", (it) => {
        if (it.type() === "error")
          went.push(`+${Date.now() - at} ${it.text().slice(0, 300)}`);
      });
      page.on("pageerror", (it) =>
        went.push(`+${Date.now() - at} thrown ${it.message.slice(0, 300)}`),
      );
      page.on("request", (it) => {
        if (it.isNavigationRequest())
          went.push(
            `+${Date.now() - at} to ${new URL(it.url()).pathname.slice(-12)}`,
          );
      });
      await page.goto(home, { waitUntil: "commit" }).catch(() => {});
      await page.waitForTimeout(4500);
      const seen = await page
        .evaluate(() => ({
          id: document.documentElement.id,
          at: location.pathname.slice(-10),
          text: document.body.innerText.replace(/\s+/g, " ").slice(0, 60),
          again: sessionStorage.getItem("opened-again"),
          log: (window as unknown as { log: string[] }).log,
        }))
        .catch((fault) => ({
          id: "?",
          at: "",
          text: `${fault}`.slice(0, 200),
          again: null,
          log: [],
        }));
      const isBroken = seen.id !== "" || /couldn|didn.t work/.test(seen.text);
      if (isBroken) count.broken += 1;
      if (seen.again) count.healed += 1;
      const faults = went.filter((it) => !/ to /.test(it));
      if (faults.length || seen.log.length) count.faults += 1;
      if (
        turn < 2 ||
        isBroken ||
        seen.again ||
        faults.length ||
        seen.log.length
      )
        report.push(`${turn} ${JSON.stringify(seen)} ${went.join(" | ")}`);
      await context.close();
    }
    throw new Error(
      `REPORT ${JSON.stringify(count)} of ${MANY}\n${report.join("\n").slice(0, 30_000)}`,
    );
  });
}
