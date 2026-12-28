import { LAST_MINUTES, ROUND_MINUTES } from "../lib/ics.js";
import { vapidKeys } from "../lib/vapid.js";

/**
 * What the page needs to know before it starts: the public half of the
 * server's push key (null until one is set) and the test's timings.
 */
export default {
  fetch() {
    return Response.json(
      {
        publicKey: vapidKeys()?.publicKey ?? null,
        roundMinutes: ROUND_MINUTES,
        lastMinutes: LAST_MINUTES,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  },
};
