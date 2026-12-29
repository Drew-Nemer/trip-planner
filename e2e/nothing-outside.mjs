// Loaded into the app before it starts. The walk never leaves the machine:
// weather, maps and drive times answer as if they were down. That keeps the
// checks steady, spares the free services, and proves that a first trip can
// be planned without them.
const realFetch = globalThis.fetch;

globalThis.fetch = (input, init) => {
  const { hostname } = new URL(input instanceof Request ? input.url : input);
  return hostname === "127.0.0.1" || hostname === "localhost"
    ? realFetch(input, init)
    : Promise.resolve(new Response(null, { status: 503 }));
};
