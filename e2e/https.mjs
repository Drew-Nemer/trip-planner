// The app over https, as people open it. Safari keeps no "secure" cookie from
// a plain http address, not even localhost, and the app then forgets who is
// holding the phone.
import { readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";

const [port, app, key, cert] = process.argv.slice(2);

https
  .createServer(
    { key: readFileSync(key), cert: readFileSync(cert) },
    (request, response) => {
      const onward = http.request(
        {
          host: "127.0.0.1",
          port: app,
          path: request.url,
          method: request.method,
          headers: { ...request.headers, "x-forwarded-proto": "https" },
        },
        (answer) => {
          const release = /\brelease=(\d+)/.exec(request.headers.cookie)?.[1];
          const headers = { ...answer.headers };
          if (release && request.url.includes("_rsc=")) {
            headers["x-nextjs-deployment-id"] = release;
          }
          const isPage = /text\/html/.test(request.headers.accept ?? "");
          setTimeout(
            () => {
              response.writeHead(answer.statusCode, headers);
              answer.pipe(response);
            },
            release && isPage ? 1600 : 0,
          );
        },
      );
      onward.on("error", () => response.writeHead(502).end());
      response.on("close", () => onward.destroy());
      request.pipe(onward);
    },
  )
  .listen(Number(port));
