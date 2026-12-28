// Runs the test on a laptop the way the host runs it: files from public/,
// functions from api/, and the address rules from vercel.json.
//
//   VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... node dev.mjs

import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT ?? 3210);
const rules = JSON.parse(await readFile(join(here, "vercel.json"), "utf8"));
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ics": "text/calendar; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

async function staticFile(path) {
  const file = normalize(
    join(here, "public", path.endsWith("/") ? `${path}index.html` : path),
  );
  if (!file.startsWith(join(here, "public"))) return null;
  try {
    return new Response(await readFile(file), {
      headers: {
        "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
      },
    });
  } catch {
    return null;
  }
}

async function answer(request) {
  const url = new URL(request.url);
  const redirect = rules.redirects.find((rule) => rule.source === url.pathname);
  if (redirect)
    return Response.redirect(new URL(redirect.destination, url), 307);
  const rewrite = rules.rewrites.find((rule) => rule.source === url.pathname);
  const path = rewrite?.destination ?? url.pathname;
  if (path.startsWith("/api/")) {
    const name = path.slice(5).replace(/[^a-z-]/g, "");
    const handler = await import(`./api/${name}.js`).catch(() => null);
    return handler
      ? handler.default.fetch(request)
      : new Response("Not found", { status: 404 });
  }
  return (await staticFile(path)) ?? new Response("Not found", { status: 404 });
}

createServer(async (incoming, outgoing) => {
  const chunks = [];
  for await (const chunk of incoming) chunks.push(chunk);
  const hasBody = incoming.method !== "GET" && incoming.method !== "HEAD";
  const response = await answer(
    new Request(`http://${incoming.headers.host}${incoming.url}`, {
      method: incoming.method,
      headers: incoming.headers,
      body: hasBody ? Buffer.concat(chunks) : undefined,
    }),
  );
  outgoing.writeHead(response.status, Object.fromEntries(response.headers));
  outgoing.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, () =>
  console.log(`Reminder test on http://localhost:${port}/test/`),
);
