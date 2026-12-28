// What the page may ask the server to send, and the message that is sent.

import { clock, ROUNDS } from "./ics.js";

/** The longest wait before sending. The function holding it lives 5 minutes. */
export const LONGEST_WAIT_SECONDS = 270;

/**
 * Only real browser push services may be sent to. Without this the server
 * would post to any address a stranger handed it.
 */
const PUSH_SERVICES = [
  /(^|\.)push\.apple\.com$/,
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
];

const BASE64URL = /^[A-Za-z0-9_-]+$/;
const ID = /^[a-z0-9-]{1,48}$/;

function isKey(value, longest) {
  return (
    typeof value === "string" &&
    value.length <= longest &&
    BASE64URL.test(value)
  );
}

function isPushService(endpoint, alsoAllowed) {
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (alsoAllowed.includes(url.host)) return true;
  return (
    url.protocol === "https:" &&
    PUSH_SERVICES.some((service) => service.test(url.hostname))
  );
}

/**
 * Checks a request to send one notification. Returns what to send, or the
 * reason it was refused. `due` is when to send, in milliseconds; without it
 * the notification goes at once. `alsoAllowed` names extra hosts, for local
 * checks.
 */
export function readPushRequest(
  body,
  { alsoAllowed = [], now = Date.now() } = {},
) {
  const refuse = (error) => ({ ok: false, error });
  if (typeof body !== "object" || body === null)
    return refuse("Not a request.");
  const { subscription, round, id, timeZone } = body;
  const due = body.due ?? now;

  if (
    typeof subscription?.endpoint !== "string" ||
    subscription.endpoint.length > 1024 ||
    !isPushService(subscription.endpoint, alsoAllowed)
  )
    return refuse("That is not a browser's push address.");
  if (
    !isKey(subscription.keys?.p256dh, 128) ||
    !isKey(subscription.keys?.auth, 64)
  )
    return refuse("The subscription's keys are missing.");
  if (!Object.hasOwn(ROUNDS, round)) return refuse("Unknown round.");
  if (typeof id !== "string" || !ID.test(id)) return refuse("Bad id.");
  if (
    !Number.isInteger(due) ||
    due < now ||
    due - now > LONGEST_WAIT_SECONDS * 1000
  )
    return refuse(
      `It must be due in the next ${LONGEST_WAIT_SECONDS} seconds.`,
    );

  return {
    ok: true,
    value: {
      subscription: {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
      },
      round,
      id,
      due: new Date(due),
      waitMs: due - now,
      timeZone: typeof timeZone === "string" ? timeZone.slice(0, 64) : "UTC",
    },
  };
}

/**
 * The notification, written in the standard "declarative" form: the phone
 * can show it by itself, even if the page's background script has been
 * cleared. `mutable` also hands it to that script, which notes when it came.
 */
export function pushMessage({ id, round, due, timeZone, origin }) {
  return JSON.stringify({
    web_push: 8030,
    notification: {
      title: `App notification: ${ROUNDS[round]}`,
      body: `Due at ${clock(due, timeZone)}. If your clock says later, it came late.`,
      navigate: `${origin}/test/`,
      tag: id,
      data: { id, due: due.getTime() },
    },
    mutable: true,
  });
}
