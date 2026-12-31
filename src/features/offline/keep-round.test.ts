import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { expect, test } from "vitest";

const TRIP = "/s/k/t/a";
const PACKING = `${TRIP}/packing`;
const BOARD = `${TRIP}/board`;

/** The saving half of the service worker, and an app whose list can grow. */
function phone() {
  const cache = new Map<string, Response>();
  const asked: string[] = [];
  const app = { things: 0 };
  const stamp = () => `stamp-${app.things}`;
  const worker = createContext({
    setTimeout,
    AbortController,
    Headers,
    Response,
    caches: {
      open: async () => ({
        match: async (path: string) => cache.get(path)?.clone(),
        put: async (path: string, page: Response) => cache.set(path, page),
        delete: async (path: string) => cache.delete(path),
        keys: async () => [],
      }),
    },
    fetch: async (path: string) => {
      asked.push(path);
      if (path.endsWith("/stamp")) {
        return Response.json({ stamp: stamp(), trips: { a: stamp() } });
      }
      return new Response(
        `<html>${app.things} things \\"stamp\\":\\"${stamp()}\\"`,
        { headers: { "Content-Type": "text/html" } },
      );
    },
  });
  runInContext("var self = globalThis", worker);
  runInContext(readFileSync("public/offline-sw.js", "utf8"), worker);
  return {
    app,
    keep: async (said: object): Promise<string[]> => {
      asked.length = 0;
      await worker.keep({ pages: [PACKING, BOARD], ...said });
      return asked.filter((path) => !path.endsWith("/stamp"));
    },
    copy: async (path: string) => await cache.get(path)?.clone().text(),
  };
}

test("a page left right after a change is saved again from the next one", async () => {
  const { app, keep, copy } = phone();
  await keep({ open: PACKING, when: "opened" });
  expect(await copy(PACKING)).toContain("0 things");
  app.things = 58;
  await keep({ open: BOARD, left: [PACKING], when: "opened" });
  expect(await copy(PACKING)).toContain("58 things");
});

test("until that worked, and then no longer", async () => {
  const { app, keep, copy } = phone();
  await keep({ open: PACKING, when: "opened" });
  app.things = 58;
  // The next page came before the first round had asked for anything.
  const cut = keep({ open: BOARD, left: [PACKING], when: "opened" });
  await Promise.all([cut, keep({ open: BOARD, when: "saved" })]);
  expect(await copy(PACKING)).toContain("58 things");
  app.things = 59;
  expect(await keep({ open: BOARD, when: "saved" })).toEqual([BOARD]);
});

test("a page of another household isn't mixed in", async () => {
  const { keep } = phone();
  const asked = await keep({ open: BOARD, left: ["/s/other/t/b/packing"] });
  expect(asked).not.toContain("/s/other/t/b/packing");
});
