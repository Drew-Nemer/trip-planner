import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, test } from "vitest";

/**
 * The saving half of the service worker, with a built app of a few files in
 * front of it. Returns what it kept and everything it asked for.
 */
async function save(built: Record<string, string>, pages: string[]) {
  const kept = new Map<string, Response>();
  const asked: string[] = [];
  const cache = {
    match: async (file: string) => kept.get(file)?.clone(),
    put: async (file: string, response: Response) => {
      kept.set(file, response);
    },
  };
  const worker = createContext({
    setTimeout,
    AbortController,
    caches: { open: async () => cache },
    fetch: async (file: string) => {
      asked.push(file);
      return file in built
        ? new Response(built[file])
        : new Response("Not Found", { status: 404 });
    },
  });
  runInContext("var self = globalThis", worker);
  runInContext(readFileSync("public/offline-sw.js", "utf8"), worker);
  const files = { used: new Set<string>(), later: new Set<string>() };
  for (const html of pages) await worker.keepFilesOf(html, "/s/k", files);
  for (let file = worker.nextOf(files); file; file = worker.nextOf(files)) {
    await worker.keepFile(file, files);
  }
  return { kept: [...kept.keys()].sort(), asked };
}

describe.each([
  ["on a computer", "/_next/static"],
  ["by Vercel", "/_next/static/immutable"],
])("the files of an app built %s", (_, root) => {
  const built = {
    [`${root}/chunks/a.css`]:
      "@font-face{src:url(../media/letters-s.1a.woff2)}",
    [`${root}/chunks/b.js`]: `x={src:"${root}/media/shelf.2b.webp"}`,
    [`${root}/media/letters-s.1a.woff2`]: "letters",
    [`${root}/media/shelf.2b.webp`]: "shelf",
    [`${root}/media/suit case.3c.webp`]: "suitcase",
  };
  const image = encodeURIComponent(`${root}/media/suit case.3c.webp`);
  const page = `<link href="${root}/chunks/a.css"><script src="${root}/chunks/b.js"></script><img src="/_next/image?url=${image}&amp;w=96">`;

  test("letters and pictures are kept too", async () => {
    const { kept } = await save(built, [page]);
    expect(kept).toEqual(Object.keys(built).sort());
  });

  test("each is asked for once, however many pages name it", async () => {
    const { asked } = await save(built, [page, page, page]);
    expect(asked.sort()).toEqual(Object.keys(built).sort());
  });

  test("so is one that is missing", async () => {
    const css = `${root}/chunks/a.css`;
    const { asked } = await save({ [css]: built[css] }, [page, page, page]);
    // Not the shelf: only the script that is missing too names it.
    expect(asked).toHaveLength(4);
  });

  describe("with a panel that is fetched when it is wanted", () => {
    const named = root.replace("/_next/", "");
    const withPanel = {
      ...built,
      [`${root}/chunks/b.js`]: `x={src:"${root}/media/shelf.2b.webp"};a.v(b=>Promise.all(["${named}/chunks/panel~1.js","${named}/chunks/panel.css"].map(b=>a.l(b))))`,
      [`${root}/chunks/panel~1.js`]: `a.v(b=>a.l("${named}/chunks/list_2-.js"))`,
      [`${root}/chunks/panel.css`]: ".panel{}",
      [`${root}/chunks/list_2-.js`]: "list",
    };

    test("its code is kept, and what that fetches in turn", async () => {
      const { kept } = await save(withPanel, [page]);
      expect(kept).toEqual(Object.keys(withPanel).sort());
    });

    test("before the drawings to choose from", async () => {
      const { asked } = await save(withPanel, [page]);
      expect(asked.at(-1)).toBe(`${root}/media/shelf.2b.webp`);
    });
  });

  test("what reads a picture is left out", async () => {
    const script = `${root}/chunks/b.js`;
    const { asked } = await save(
      {
        [script]: `[new URL("${root}/media/reader.4d.js"),"${root}/media/english.5e.gz","${root}/media/map.6f.mjs"]`,
      },
      [`<script src="${script}"></script>`],
    );
    expect(asked).toEqual([script]);
  });
});

test("a round that was cut short is made up for, though no page is due", async () => {
  const stores = new Map<string, Map<string, Response>>();
  const open = async (name: string) => {
    const kept = stores.get(name) ?? new Map<string, Response>();
    stores.set(name, kept);
    return {
      match: async (file: string) => kept.get(file)?.clone(),
      put: async (file: string, response: Response) => {
        kept.set(file, response);
      },
      keys: async () => [],
    };
  };
  const late = "/_next/static/chunks/panel.js";
  const app: Record<string, string> = {
    "/s/k": String.raw`<html>\"stamp\":\"one\"<script src="/_next/static/chunks/a.js"></script>`,
    "/s/k/stamp": JSON.stringify({ stamp: "one", trips: {} }),
    "/_next/static/chunks/a.js": `a.l("static/chunks/panel.js")`,
    [late]: "panel",
  };
  let isOut = true;
  let asked: string[] = [];
  const worker = createContext({
    setTimeout,
    AbortController,
    Headers,
    Response,
    URL,
    location: { origin: "https://trip.test" },
    caches: { open },
    fetch: async (file: string) => {
      asked.push(file);
      if (isOut && file === late) throw new TypeError("no signal");
      return new Response(app[file], {
        headers: {
          "Content-Type": "text/html",
          Date: new Date().toUTCString(),
        },
      });
    },
  });
  runInContext("var self = globalThis", worker);
  runInContext(readFileSync("public/offline-sw.js", "utf8"), worker);

  await worker.keep({ open: "/s/k", when: "settled" });
  expect(asked).toContain(late);
  expect(stores.get("assets-v1")?.has(late)).toBe(false);

  isOut = false;
  asked = [];
  await worker.keep({ open: "/s/k", when: "opened" });
  expect(asked).toEqual(["/s/k/stamp", late]);
  expect(stores.get("assets-v1")?.has(late)).toBe(true);

  asked = [];
  await worker.keep({ open: "/s/k", when: "opened" });
  expect(asked).toEqual(["/s/k/stamp"]);
});
