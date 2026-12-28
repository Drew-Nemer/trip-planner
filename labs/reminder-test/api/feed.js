import { deviceKind } from "../lib/device.js";
import { feedFile } from "../lib/ics.js";

/**
 * The test calendar a phone subscribes to. It is written afresh for every
 * request, so each copy can say when it was made.
 */
export default {
  fetch(request) {
    const query = new URL(request.url).searchParams;
    const from = new Date(Number(query.get("from")));
    if (Number.isNaN(from.getTime()))
      return new Response("Missing start time.", { status: 400 });
    const now = new Date();
    console.log(
      JSON.stringify({
        event: "feed",
        device: deviceKind(request.headers.get("user-agent")),
        from: from.toISOString(),
        at: now.toISOString(),
      }),
    );
    return new Response(
      feedFile({ from, timeZone: query.get("tz") ?? "UTC", now }),
      {
        headers: {
          "Content-Type": "text/calendar; charset=utf-8",
          "Content-Disposition":
            'inline; filename="reminder-test-calendar.ics"',
          "Cache-Control": "no-store",
        },
      },
    );
  },
};
