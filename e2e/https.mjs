// The app over https, as people open it. Safari keeps no "secure" cookie from
// a plain http address, not even localhost, and the app then forgets who is
// holding the phone.
//
// It also plays a release, for the browser that asks for one with a cookie:
// `release=1` for the version that is open, then `release=2` and on for each
// newer one. That has a worker of its own, and files that start at once but
// take a moment.
import { readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";

const [port, app, key, cert] = process.argv.slice(2);

/** How long some of a newer one's files take. Its worker is there sooner. */
const FILES_MS = 2500;
/** So many of them. More would take up the line, and the worker waits too. */
const SLOW_FILES = 4;
/** Per release, when its page was asked for and how many files were slow. */
const opened = new Map();

https
  .createServer(
    { key: readFileSync(key), cert: readFileSync(cert) },
    (request, response) => {
      const release = /\brelease=(\d+)/.exec(request.headers.cookie)?.[1];
      const isWorker = release && request.url === "/sw.js";
      const isFile = release && request.url.startsWith("/_next/static/");
      const isPage = request.headers.accept?.includes("text/html");
      if (release > 1 && isPage && !opened.has(release)) {
        opened.set(release, { at: Date.now(), slow: 0 });
      }
      const open = opened.get(release);
      const isSlow =
        isFile && request.url.includes(".js") && open?.slow < SLOW_FILES;
      if (isSlow) open.slow += 1;
      const onward = http.request(
        {
          host: "127.0.0.1",
          port: app,
          path: request.url,
          method: request.method,
          headers: {
            ...request.headers,
            ...(isWorker && { "accept-encoding": "identity" }),
            "x-forwarded-proto": "https",
          },
        },
        (answer) => {
          const headers = { ...answer.headers };
          if (isWorker) {
            delete headers["content-length"];
            delete headers.etag;
          }
          // Nobody has the files of a new version yet.
          if (isFile) headers["cache-control"] = "no-store";
          response.writeHead(answer.statusCode, headers);
          response.flushHeaders();
          const send = () => answer.pipe(response, { end: !isWorker });
          setTimeout(send, isSlow ? open.at + FILES_MS - Date.now() : 0);
          if (isWorker) answer.on("end", () => response.end(`// ${release}`));
        },
      );
      onward.on("error", () => response.writeHead(502).end());
      response.on("close", () => onward.destroy());
      request.pipe(onward);
    },
  )
  .listen(Number(port));
