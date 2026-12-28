import { FEED_MINUTES } from "../lib/ics.js";
import { LONGEST_WAIT_SECONDS } from "../lib/push-request.js";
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
        feedMinutes: FEED_MINUTES,
        longestWaitSeconds: LONGEST_WAIT_SECONDS,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  },
};
