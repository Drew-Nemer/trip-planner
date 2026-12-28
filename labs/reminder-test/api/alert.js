import { alertFile, ROUNDS } from "../lib/ics.js";

const HALF_HOUR = 30 * 60_000;

/** A calendar file holding one alert, due at the moment the page chose. */
export default {
  fetch(request) {
    const query = new URL(request.url).searchParams;
    const now = new Date();
    const at = new Date(Number(query.get("at")));
    const round = query.get("round") ?? "";
    const near = Math.abs(at.getTime() - now.getTime()) <= HALF_HOUR;
    if (!near || !Object.hasOwn(ROUNDS, round))
      return new Response("That alert has expired. Start the round again.", {
        status: 400,
      });
    const file = alertFile({
      at,
      round,
      timeZone: query.get("tz") ?? "UTC",
      now,
    });
    return new Response(file, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="reminder-test.ics"',
        "Cache-Control": "no-store",
      },
    });
  },
};
