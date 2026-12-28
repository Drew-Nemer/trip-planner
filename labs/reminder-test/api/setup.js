import { vapidKeys } from "../lib/vapid.js";

/** The public half of the server's push key, or null until one is set. */
export default {
  fetch() {
    return Response.json(
      { publicKey: vapidKeys()?.publicKey ?? null },
      { headers: { "Cache-Control": "no-store" } },
    );
  },
};
