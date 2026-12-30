import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** Where Google sends people back to once they have said yes or no. */
export const GMAIL_PATH = "/auth/gmail/callback";

/** The cookie that remembers which trip a check of Gmail is for. */
export const GMAIL_CHECK = "gmail-check";

/** Read-only, and asked for only at the moment she taps "Check my Gmail". */
const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

/**
 * The Google client that reading Gmail runs under, or null when it is not
 * set up. Without it the app offers pasting a confirmation and nothing else.
 */
export function gmailClient(): { id: string; secret: string } | null {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  return id && secret ? { id, secret } : null;
}

/** Where a check was asked for, which is where it leads back to. */
export type LookedFrom = {
  /** The plan whose booking is looked for, if it is about one. */
  planId?: string;
  /** The page she was on, where that isn't the trip's days. */
  page?: "bookings";
};

/** What is kept, in an httpOnly cookie, while she is at Google. */
export type GmailCheck = LookedFrom & {
  /** Proves the answer from Google belongs to the check this browser began. */
  state: string;
  /** Proves to Google that the one asking for the pass began the check. */
  verifier: string;
  /** The address Google was told to come back to, repeated when trading. */
  returnTo: string;
  spaceKey: string;
  tripId: string;
};

export function beginCheck(
  spaceKey: string,
  tripId: string,
  returnTo: string,
  { planId, page }: LookedFrom = {},
): GmailCheck {
  return {
    state: randomBytes(24).toString("base64url"),
    verifier: randomBytes(48).toString("base64url"),
    returnTo,
    spaceKey,
    tripId,
    planId,
    page,
  };
}

/** The check a cookie holds, or null when it is missing or not one of ours. */
export function readCheck(cookie: string | undefined): GmailCheck | null {
  try {
    const held: Partial<GmailCheck> = JSON.parse(cookie ?? "");
    const whole = [
      held.state,
      held.verifier,
      held.returnTo,
      held.spaceKey,
      held.tripId,
    ].every((part) => typeof part === "string" && part.length > 0);
    return whole ? (held as GmailCheck) : null;
  } catch {
    return null;
  }
}

/** Google's page that asks her whether this app may read her mail. */
export function consentAddress(clientId: string, check: GmailCheck): string {
  const address = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  address.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: check.returnTo,
    response_type: "code",
    scope: SCOPE,
    // A pass for this one check; no standing key to her mailbox.
    access_type: "online",
    state: check.state,
    code_challenge: createHash("sha256")
      .update(check.verifier)
      .digest("base64url"),
    code_challenge_method: "S256",
    // She may have several Google accounts; let her say which.
    prompt: "select_account",
  }).toString();
  return address.toString();
}

/**
 * Trades Google's one-time code for a pass to read mail. The pass lasts an
 * hour at most, is held only for the length of the request that uses it,
 * and is never stored, logged or sent to the browser. Null when refused.
 */
export async function passFor(
  code: string,
  check: GmailCheck,
): Promise<string | null> {
  const client = gmailClient();
  if (!client) return null;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      code_verifier: check.verifier,
      redirect_uri: check.returnTo,
      client_id: client.id,
      client_secret: client.secret,
    }),
    cache: "no-store",
  });
  const answer: { access_token?: string; scope?: string; error?: string } =
    await response.json();
  if (!response.ok || !answer.access_token) {
    // Google's reason only: never the code, the secret or a pass.
    console.error(`Gmail check refused: ${answer.error ?? response.status}`);
    return null;
  }
  // She can untick the box on Google's page; then there is nothing to read.
  return answer.scope?.split(" ").includes(SCOPE) ? answer.access_token : null;
}
