// What the page may ask the server to send, and the message that is sent.

/** The longest wait before sending. The function holding it lives 2 minutes. */
export const LONGEST_WAIT_SECONDS = 60;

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
 * Checks a request to send one test notification. Returns what to send, or
 * the reason it was refused. `waitSeconds` gives the person time to lock the
 * phone first. `alsoAllowed` names extra hosts, for local checks.
 */
export function readPushRequest(body, { alsoAllowed = [] } = {}) {
  const refuse = (error) => ({ ok: false, error });
  if (typeof body !== "object" || body === null)
    return refuse("Not a request.");
  const { subscription, id, waitSeconds = 0 } = body;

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
  if (typeof id !== "string" || !ID.test(id)) return refuse("Bad id.");
  if (
    !Number.isInteger(waitSeconds) ||
    waitSeconds < 0 ||
    waitSeconds > LONGEST_WAIT_SECONDS
  )
    return refuse(`The wait must be 0 to ${LONGEST_WAIT_SECONDS} seconds.`);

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
      id,
      waitSeconds,
    },
  };
}

/**
 * What the test says. It reads like a real reminder: the title alone tells
 * what to do and when, with the time first in case the phone cuts it short.
 * The page shows the same words, so both must change together.
 */
export const EXAMPLE = {
  title: "Leave by 6:15 PM for dinner at Harrison's",
  body: "This one is only a test. Tap it to finish.",
};

/**
 * The notification, written in the standard "declarative" form: the phone
 * can show it by itself, even if the page's background script has been
 * cleared. `mutable` also hands it to that script, which notes when it came.
 * Tapping it opens the page with its id, so the page knows it was seen.
 */
export function pushMessage({ id, origin }) {
  return JSON.stringify({
    web_push: 8030,
    notification: {
      ...EXAMPLE,
      navigate: `${origin}/test/?tapped=${id}`,
      tag: id,
      data: { id },
    },
    mutable: true,
  });
}
