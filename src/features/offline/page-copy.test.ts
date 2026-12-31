import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { expect, test, vi } from "vitest";

const PAGE = "/s/k/t/a/schedule";
const html = (says: string) =>
  new Response(`<html>${says}`, { headers: { "Content-Type": "text/html" } });

/** The whole service worker, on a phone that has kept one page. */
function phone(
  answer: (asked: unknown) => Promise<Response>,
  kept = html("the good one"),
) {
  const pages = new Map<string, Response>([[PAGE, kept]]);
  const heard = new Map<string, (event: unknown) => void>();
  const cache = {
    match: async (at: string) => pages.get(String(at))?.clone(),
    put: async (at: string, page: Response) => {
      const whole = page.clone();
      await page.arrayBuffer();
      pages.set(String(at), whole);
    },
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
  const ask = async (path: string, mode: string) => {
    const after: Promise<unknown>[] = [];
    let given: Promise<Response> | undefined;
    heard.get("fetch")?.({
      request: { method: "GET", mode, url: `https://app.test${path}` },
      respondWith: (answered: Promise<Response>) => {
        given = answered;
      },
      waitUntil: (work: Promise<unknown>) => after.push(work),
    });
    return { answer: await given, after };
  };
  return {
    ask,
    async open(path = PAGE) {
      const { answer: page, after } = await ask(path, "navigate");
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

const NEWER = '<script src="/_next/static/chunks/newer.js"></script>';

test.each([
  ["no signal", () => Promise.reject(new TypeError("Load failed"))],
  ["not there yet", async () => new Response("no", { status: 404 })],
])("a page without its scripts leaves the good one: %s", async (_, script) => {
  const there = phone(async (asked) =>
    typeof asked === "string" ? script() : html(NEWER),
  );
  expect((await there.open()).text).toContain("newer.js");
  expect(await there.kept()).toContain("the good one");
});

test("a page takes the old one's place once its scripts are here", async () => {
  const there = phone(async (asked) =>
    typeof asked === "string" ? new Response("newer()") : html(NEWER),
  );
  await there.open();
  expect(await there.kept()).toContain("newer.js");
});

test.each([
  ["a page", "navigate", "/s/k/t/a/outfits"],
  ["a file", "no-cors", "/_next/static/a.js"],
])("%s still comes when it can't be kept", async (_, mode, path) => {
  const there = phone(async () => {
    const fresh = html("fresh");
    // What Safari does when whoever asked has left meanwhile.
    fresh.clone = () => {
      throw new Error("Context is stopped");
    };
    return fresh;
  });
  const { answer } = await there.ask(path, mode);
  expect(await answer?.text()).toContain("fresh");
});

test("a worker isn't done with a file before all of it is here", async () => {
  let send = (_: string) => {};
  const slowly = new ReadableStream({
    start(body) {
      send = (part) => {
        body.enqueue(new TextEncoder().encode(part));
        if (part === "wer()") body.close();
      };
    },
  });
  const there = phone(async () => new Response(slowly));
  const { answer, after } = await there.ask("/_next/static/a.js", "no-cors");
  const done = vi.fn();
  const all = Promise.all(after).then(done);
  send("ne");
  await new Promise((soon) => setTimeout(soon, 20));
  expect(done).not.toHaveBeenCalled();
  send("wer()");
  await all;
  expect(await answer?.text()).toBe("newer()");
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
