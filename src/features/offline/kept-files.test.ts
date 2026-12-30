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
  for (const file of files.later) await worker.keepFile(file, files);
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
});
