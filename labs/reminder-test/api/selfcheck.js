import { createECDH, randomBytes } from "node:crypto";
import push from "./push.js";

export const config = { maxDuration: 300 };

/**
 * Temporary: proves the host holds a send for the full wait. Sends to a phone
 * that does not exist, through the same code a real round uses, so the push
 * service answers "no such device" and the log shows when it was sent.
 */
export default {
  fetch(request) {
    const url = new URL(request.url);
    const phone = createECDH("prime256v1");
    phone.generateKeys();
    const waitSeconds = Number(url.searchParams.get("wait") ?? 0);
    return push.fetch(
      new Request(new URL("/api/push", url), {
        method: "POST",
        headers: request.headers,
        body: JSON.stringify({
          subscription: {
            endpoint: `https://web.push.apple.com/${randomBytes(96).toString("base64url")}`,
            keys: {
              p256dh: phone.getPublicKey().toString("base64url"),
              auth: randomBytes(16).toString("base64url"),
            },
          },
          round: "locked",
          id: `selfcheck-${waitSeconds}`,
          waitSeconds,
          timeZone: "America/New_York",
        }),
      }),
    );
  },
};
