import { z } from "zod";

/**
 * Only real browser push services may be sent to. Without this the server
 * would post to any address a stranger wrote into the database.
 */
const SERVICES = [
  /(^|\.)push\.apple\.com$/,
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
];

/** One more host, for trying reminders on a laptop. Never set where it runs. */
const FOR_CHECKS = process.env.PUSH_HOST_FOR_CHECKS;

export function isPushService(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  if (FOR_CHECKS && url.host === FOR_CHECKS) return true;
  return url.port === "" && SERVICES.some((one) => one.test(url.hostname));
}

const key = (longest: number) =>
  z
    .string()
    .max(longest)
    .regex(/^[\w-]+$/);

/** What a browser hands over when someone allows notifications. */
export const subscriptionShape = z.object({
  endpoint: z.string().max(1024).refine(isPushService),
  keys: z.object({ p256dh: key(128), auth: key(64) }),
});
export type Subscription = z.infer<typeof subscriptionShape>;
