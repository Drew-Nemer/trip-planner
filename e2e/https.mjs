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

/** How long the files of a newer one take. Its worker is there before that. */
const FILES_MS = 2500;
/** When its first file was asked for. */
const askedAt = new Map();
/** How many of its files are slow. More would keep its worker waiting too. */
const SLOW = 4;
const slow = new Map();

https
  .createServer(
    { key: readFileSync(key), cert: readFileSync(cert) },
    (request, response) => {
      const release = /\brelease=(\d+)/.exec(request.headers.cookie)?.[1];
      const isWorker = release && request.url === "/sw.js";
      const isFile = release && request.url.startsWith("/_next/static/");
      const isPage = /text\/html/.test(request.headers.accept);
      if (release && isPage && !askedAt.has(release)) {
        askedAt.set(release, Date.now());
        console.error(`release ${release} page ${request.url.slice(0, 5)}`);
      }
      const since = () => Date.now() - (askedAt.get(release) ?? Date.now());
      const log = (what) =>
        release > 1 &&
        console.error(`release ${release} +${since()} ms: ${what}`);
      if (request.url.startsWith("/took/")) {
        log(request.url);
        return response.writeHead(204).end();
      }
      if (/sw\.js|\/offline\//.test(request.url)) log(`asked ${request.url}`);
      if (isFile) {
        response.on("close", () => {
          if (!response.writableFinished) log(`CUT ${request.url}`);
        });
      }
      const count = slow.get(release) ?? 0;
      const isSlow =
        release > 1 &&
        askedAt.has(release) &&
        isFile &&
        /\.js/.test(request.url) &&
        count < SLOW;
      if (isSlow) slow.set(release, count + 1);
      const filesAt = isSlow ? askedAt.get(release) + FILES_MS : 0;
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
          if (isSlow && release % 2) {
            answer.once("data", (piece) => {
              answer.pause();
              const half = piece.length >> 1;
              response.write(piece.subarray(0, half));
              setTimeout(() => {
                response.write(piece.subarray(half));
                send();
              }, filesAt - Date.now());
            });
          } else setTimeout(send, isSlow ? filesAt - Date.now() : 0);
          if (isWorker) answer.on("end", () => response.end(`// ${release}`));
        },
      );
      onward.on("error", () => response.writeHead(502).end());
      response.on("close", () => onward.destroy());
      request.pipe(onward);
    },
  )
  .listen(Number(port));
