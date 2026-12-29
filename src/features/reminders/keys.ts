import "server-only";
import { createECDH } from "node:crypto";

export type PushKeys = { publicKey: string; privateKey: string };

const KEY_BYTES = 32;

/** The public half of the key, which browsers are given to know this app by. */
function publicKeyFor(privateKey: string): string {
  const bytes = Buffer.from(privateKey, "base64url");
  if (bytes.length !== KEY_BYTES) throw new Error("Not a whole key");
  const pair = createECDH("prime256v1");
  pair.setPrivateKey(bytes);
  return pair.getPublicKey("base64url");
}

/**
 * The app's identity for sending reminders: made once for each copy of the
 * app and kept in its host's settings. Only the private half is set, so the
 * two can't disagree. Null until then, and with no key there is no trace of
 * reminders anywhere in the app.
 */
export function pushKeys(): PushKeys | null {
  // Only in this release: the key is set, but the app's address isn't, so
  // nothing could be sent yet. The next release takes this out again.
  if (process.env.VERCEL_ENV === "production") return null;
  // A pasted key can bring a space or a line end along.
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!privateKey) return null;
  try {
    return { publicKey: publicKeyFor(privateKey), privateKey };
  } catch {
    // Never the value itself.
    console.error("VAPID_PRIVATE_KEY is not a whole key: reminders are off");
    return null;
  }
}
