import { waitUntil } from "@vercel/functions";
import { sendNotification } from "web-push";
import { deviceKind } from "../lib/device.js";
import { pushMessage, readPushRequest } from "../lib/push-request.js";
import { vapidKeys } from "../lib/vapid.js";

// The function stays alive for the wait, then sends.
export const config = { maxDuration: 300 };

/** A notification that is this late is no use, so the push service drops it. */
const KEEP_SECONDS = 600;
/** Most sends one running copy of this function accepts in ten minutes. */
const MOST_SENDS = 40;
const TEN_MINUTES = 600_000;
/** Hosts allowed besides the real push services, for checks on a laptop. */
const ALSO_ALLOWED = (process.env.PUSH_HOSTS_FOR_CHECKS ?? "")
  .split(",")
  .filter(Boolean);

const recentSends = [];

function tooMany(now) {
  while (recentSends.length && now - recentSends[0] > TEN_MINUTES)
    recentSends.shift();
  if (recentSends.length >= MOST_SENDS) return true;
  recentSends.push(now);
  return false;
}

/** This site's address as the visitor sees it, behind the host's own front door. */
function siteOrigin(request) {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? url.host;
  const scheme = request.headers.get("x-forwarded-proto") ?? url.protocol;
  return `${scheme.replace(":", "")}://${host}`;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Sends one notification and says how the push service answered. */
async function send(job, { origin, keys, device }) {
  const { subscription, id, round, due, timeZone } = job;
  const started = Date.now();
  const outcome = { id, round, device, due: due.toISOString() };
  try {
    const response = await sendNotification(
      subscription,
      pushMessage({ id, round, due, timeZone, origin }),
      {
        // Who is sending, for the push service: it must be an https address.
        vapidDetails: { subject: origin.replace(/^http:/, "https:"), ...keys },
        TTL: KEEP_SECONDS,
        urgency: "high",
      },
    );
    Object.assign(outcome, { accepted: true, status: response.statusCode });
  } catch (error) {
    Object.assign(outcome, {
      accepted: false,
      status: error.statusCode ?? null,
      reason: String(error.body || error.message).slice(0, 300),
    });
  }
  outcome.sentLateMs = started - due.getTime();
  console.log(JSON.stringify({ event: "push", ...outcome }));
  return outcome;
}

/**
 * Sends a notification to the phone that asked, now or after a wait. With a
 * wait the answer comes back at once and the send happens in the background.
 */
export default {
  async fetch(request) {
    if (request.method !== "POST")
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    const keys = vapidKeys();
    if (!keys)
      return Response.json(
        { error: "Notifications are not set up on this server yet." },
        { status: 503 },
      );
    const read = readPushRequest(await request.json().catch(() => null), {
      alsoAllowed: ALSO_ALLOWED,
    });
    if (!read.ok) return Response.json({ error: read.error }, { status: 400 });
    if (tooMany(Date.now()))
      return Response.json(
        { error: "Too many tries in ten minutes. Wait a little." },
        { status: 429 },
      );

    const { waitMs, ...job } = read.value;
    const context = {
      origin: siteOrigin(request),
      keys,
      device: deviceKind(request.headers.get("user-agent")),
    };
    if (waitMs === 0) {
      const outcome = await send(job, context);
      return Response.json(outcome, { status: outcome.accepted ? 200 : 502 });
    }
    waitUntil(sleep(waitMs).then(() => send(job, context)));
    return Response.json({ id: job.id }, { status: 202 });
  },
};
