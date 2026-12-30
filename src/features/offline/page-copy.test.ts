import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { expect, test, vi } from "vitest";

const PAGE = "/s/k/t/a/schedule";
const html = (says: string) =>
  new Response(`<html>${says}`, { headers: { "Content-Type": "text/html" } });

/** The whole service worker, on a phone that has kept one page. */
function phone(answer: () => Promise<Response>, kept = html("the good one")) {
  const pages = new Map<string, Response>([[PAGE, kept]]);
  const heard = new Map<string, (event: unknown) => void>();
  const cache = {
    match: async (at: string) => pages.get(String(at))?.clone(),
    put: async (at: string, page: Response) => void pages.set(String(at), page),
  };
  const worker = createContext({
    setTimeout,
    AbortController,
    URL,
    Response,
    Headers,
    Blob,
    Request,
    location: new URL("https://app.test"),
    caches: { open: async () => cache },
    fetch: answer,
    addEventListener: (name: string, does: () => void) => heard.set(name, does),
  });
  runInContext("var self = globalThis", worker);
  worker.importScripts = () =>
    runInContext(readFileSync("public/offline-sw.js", "utf8"), worker);
  runInContext(readFileSync("public/sw.js", "utf8"), worker);
  return {
    async open(path = PAGE) {
      const after: Promise<unknown>[] = [];
      let shown: Promise<Response> | undefined;
      heard.get("fetch")?.({
        request: {
          method: "GET",
          mode: "navigate",
          url: `https://app.test${path}`,
        },
        respondWith: (page: Promise<Response>) => {
          shown = page;
        },
        waitUntil: (work: Promise<unknown>) => after.push(work),
      });
      const page = await shown;
      const said = { status: page?.status, text: await page?.text() };
      await Promise.all(after);
      return said;
    },
    /** What a page says to the worker. */
    tell: (data: object) => heard.get("message")?.({ data }),
    kept: async () => await pages.get(PAGE)?.clone().text(),
  };
}

test.each([
  ["no signal", () => Promise.reject(new TypeError("Load failed"))],
  ["the app is down", async () => new Response("oops", { status: 503 })],
  ["nothing answers", () => new Promise<Response>(() => {})],
])("the kept page opens: %s", async (_, answer) => {
  expect((await phone(answer).open()).text).toContain("the good one");
});

test("a page never kept says so instead of a browser's error", async () => {
  const there = phone(() => Promise.reject(new TypeError("Load failed")));
  const { status, text } = await there.open("/s/k/t/a/outfits");
  expect([status, text?.includes("No signal")]).toEqual([503, true]);
});

test("a fresh page is shown and takes the old one's place", async () => {
  const there = phone(async () => html("fresh"));
  expect((await there.open()).text).toContain("fresh");
  expect(await there.kept()).toContain("fresh");
});

test("a page that failed halfway never takes the place of a good one", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const there = phone(async () => html(':E{\\"digest\\":\\"1\\"}'));
  await there.open();
  expect(await there.kept()).toContain("the good one");
});

test("Refresh waits for a slow app, where opening takes the copy", async () => {
  const slowly = () =>
    new Promise<Response>((done) => setTimeout(done, 1500, html("fresh")));
  const there = phone(slowly);
  expect((await there.open()).text).toContain("the good one");
  // The line was slow a moment ago, so this comes from the copy at once.
  expect((await there.open()).text).toContain("the good one");
  there.tell({ type: "newest" });
  expect((await there.open()).text).toContain("fresh");
  // It counts once: the next page is opened as ever.
  expect((await there.open()).text).toContain("fresh");
});

test("Refresh without a signal still shows the copy", async () => {
  const there = phone(() => Promise.reject(new TypeError("Load failed")));
  there.tell({ type: "newest" });
  expect((await there.open()).text).toContain("the good one");
  expect(await there.kept()).toContain("the good one");
});
