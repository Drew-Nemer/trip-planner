// Stands in for the part of Supabase between the app and the database: what
// the app asks of /rest/v1 goes to PostgREST. The publishable key is dropped
// on the way, because PostgREST would try to read it as a sign-in.
import http from "node:http";

const [port, postgrest] = process.argv.slice(2);

http
  .createServer((request, response) => {
    if (!request.url.startsWith("/rest/v1/")) {
      response.writeHead(404).end();
      return;
    }
    const { authorization: _, host: __, ...headers } = request.headers;
    const onward = http.request(
      `http://127.0.0.1:${postgrest}${request.url.slice("/rest/v1".length)}`,
      { method: request.method, headers },
      (answer) => {
        response.writeHead(answer.statusCode, answer.headers);
        answer.pipe(response);
      },
    );
    onward.on("error", () => response.writeHead(502).end());
    request.pipe(onward);
  })
  .listen(Number(port), "127.0.0.1");
