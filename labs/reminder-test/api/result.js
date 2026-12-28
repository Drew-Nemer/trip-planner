/** Longest results text kept, in characters. */
const LONGEST = 6000;

/** Writes the tester's results to the server's log, as a backup to pasting them. */
export default {
  async fetch(request) {
    if (request.method !== "POST")
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    const text = (await request.text()).slice(0, LONGEST);
    console.log(JSON.stringify({ event: "results", text }));
    return new Response(null, { status: 204 });
  },
};
