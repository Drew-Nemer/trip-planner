import "server-only";
import { sendNotification, WebPushError } from "web-push";
import type { PushKeys } from "./keys";
import { isPushService, type Subscription } from "./push-service";

export type Message = {
  title: string;
  body: string;
  /** The page a tap opens, from the site's root. */
  open: string;
  /** A newer message with the same tag takes the older one's place. */
  tag: string;
  /** Set on the test, which the app looks for afterwards. */
  test?: string;
};

/**
 * "gone": the phone took the connection back, so never try it again.
 * "later": the service was busy or silent. "refused": it won't take this one.
 */
export type Outcome = "sent" | "gone" | "later" | "refused";

const TIMEOUT_MS = 10_000;

/** Sends one message to one phone and says how that went. */
export async function send(
  to: Subscription,
  message: Message,
  {
    keys,
    address,
    ttlSeconds,
  }: {
    keys: PushKeys;
    /** This app's own address: the push service wants to know who is sending. */
    address: string;
    /** How long the message is worth delivering, for a phone with no signal. */
    ttlSeconds: number;
  },
): Promise<Outcome> {
  if (!isPushService(to.endpoint)) return "refused";
  const { title, body, open, tag, test } = message;
  // The standard "declarative" form: an iPhone can show it by itself, even
  // if the app's background script was cleared. `mutable` also hands it to
  // that script when there is one.
  const payload = JSON.stringify({
    web_push: 8030,
    notification: {
      title,
      body,
      navigate: `${address}${open}`,
      tag,
      data: { open, ...(test ? { test } : {}) },
    },
    mutable: true,
  });
  try {
    await sendNotification(to, payload, {
      vapidDetails: {
        subject: address.replace(/^http:/, "https:"),
        ...keys,
      },
      TTL: Math.max(0, Math.round(ttlSeconds)),
      urgency: "high",
      timeout: TIMEOUT_MS,
    });
    return "sent";
  } catch (error) {
    if (!(error instanceof WebPushError)) return "later";
    if (error.statusCode === 404 || error.statusCode === 410) return "gone";
    if (error.statusCode === 429 || error.statusCode >= 500) return "later";
    return "refused";
  }
}
