// The server's push identity: a key pair made once. Only the private half is
// kept, in the host's settings, and it never leaves the server. The public
// half is worked out from it, so there is one thing to set and no way for the
// two to disagree.

import { createECDH } from "node:crypto";

/** The public half of a private VAPID key, both as web-safe base64. */
export function publicKeyFor(privateKey) {
  const pair = createECDH("prime256v1");
  pair.setPrivateKey(Buffer.from(privateKey, "base64url"));
  return pair.getPublicKey("base64url");
}

/** The key pair from the environment, or null when it has not been set. */
export function vapidKeys() {
  // A pasted key can bring a space or a line end along.
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!privateKey) return null;
  return { publicKey: publicKeyFor(privateKey), privateKey };
}
