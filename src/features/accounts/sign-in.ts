import { routes, spaceKeyIn } from "@/lib/routes";

/** Where Google sends people back to once they have signed in. */
export const SIGN_IN_PATH = "/auth/callback";

/** Waits a moment there, and then asks for the return page once more. */
export const LOOK_AGAIN_PATH = `${SIGN_IN_PATH}/again`;

/** The cookie that holds the space being saved while its owner signs in. */
export const PENDING_SPACE = "space-to-save";

/** The cookie that holds what this device started before its first sign-in. */
export const OWN_SPACES = "own-spaces";

/** The cookie that remembers for a moment where the last sign-in led. */
export const LED_TO = "signed-in-to";

/** Added to an address when signing in did not finish, so the page can say. */
export const SIGN_IN_FAILED = "sign-in";

/** Added to the start page's address after signing out, so it can say so. */
export const SIGNED_OUT = "signed-out";

/** For a cookie that only the return page needs, `seconds` long at most. */
export const forReturn = (seconds: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: SIGN_IN_PATH,
  maxAge: seconds,
});

/** What is remembered while someone is away at Google. */
export type PendingSave = { spaceKey: string; back: string };

/** Pages under a household, with an optional section: `/profile#sharing`. */
const INSIDE = /^(\/[\w-]+)*(#[\w-]+)?$/;

/**
 * The address to land on after signing in: the page the person started from
 * when it belongs to the household being saved, and that household's own
 * page for anything else. What is asked for comes from the browser, so it is
 * never trusted to lead out of the household, let alone out of the app.
 */
export function landingIn(spaceKey: string, backTo?: unknown): string {
  const home = routes.space(spaceKey);
  if (typeof backTo !== "string" || !backTo.startsWith(home)) return home;
  return INSIDE.test(backTo.slice(home.length)) ? backTo : home;
}

/** The cookie's value: the space being saved and where to land afterwards. */
export function pendingSave(spaceKey: string, backTo?: unknown): string {
  const pending: PendingSave = { spaceKey, back: landingIn(spaceKey, backTo) };
  return JSON.stringify(pending);
}

/** Reads the cookie back, checking it again: a cookie can be changed. */
export function readPendingSave(
  cookie: string | undefined,
): PendingSave | null {
  if (!cookie) return null;
  let held: unknown;
  try {
    held = JSON.parse(cookie);
  } catch {
    held = null;
  }
  // The first version stored the key alone, and one may be in flight.
  const { spaceKey, back } =
    held && typeof held === "object"
      ? (held as Record<string, unknown>)
      : { spaceKey: cookie, back: undefined };
  const key = typeof spaceKey === "string" ? spaceKeyIn(spaceKey) : null;
  return key ? { spaceKey: key, back: landingIn(key, back) } : null;
}

/** Hardly anyone has more than one, and a cookie holds only so much. */
const MOST_OWN = 5;

/** The cookie's value: the device's own households, by key. */
export function ownSpaces(keys: unknown): string {
  return JSON.stringify(Array.isArray(keys) ? keys.slice(0, MOST_OWN) : []);
}

/** Reads the cookie back, checking it again: a cookie can be changed. */
export function readOwnSpaces(cookie: string | undefined): string[] {
  if (!cookie) return [];
  try {
    const held: unknown = JSON.parse(cookie);
    if (!Array.isArray(held)) return [];
    return held
      .slice(0, MOST_OWN)
      .filter((key) => typeof key === "string" && spaceKeyIn(key) === key);
  } catch {
    return [];
  }
}

/** The cookie's value: the code of a sign-in that worked, and where it led. */
export function ledTo(code: string, place: string): string {
  return JSON.stringify({ code, place });
}

/**
 * Where the sign-in with this very code led, or null when it is not known.
 * Checked again, like every cookie: it never leads out of the app.
 */
export function readLedTo(
  cookie: string | undefined,
  code: string,
): string | null {
  if (!cookie) return null;
  try {
    const held: { code?: unknown; place?: unknown } | null = JSON.parse(cookie);
    if (held?.code !== code || typeof held.place !== "string") return null;
    if (held.place === "/") return "/";
    const key = spaceKeyIn(held.place);
    return key ? landingIn(key, held.place) : null;
  } catch {
    return null;
  }
}

/**
 * What to ask the return page for the next time, or null when it has been
 * asked often enough. A phone can ask for it twice at once and leave the
 * cookies out of one of the two: seen in Safari on the live app. That one
 * cannot sign anyone in, while the other one just did.
 */
export function lookAgain(search: URLSearchParams, most = 3): string | null {
  const looks = Number(search.get("again") ?? 0);
  if (!(looks >= 0 && looks < most)) return null;
  const next = new URLSearchParams(search);
  next.set("again", String(looks + 1));
  return next.toString();
}

/**
 * An address with the notice that signing in did not finish. `stopped` is
 * for someone who turned back at Google; an invite then just opens the trip.
 */
export function signInFailedAt(
  place: string,
  how: "failed" | "stopped" = "failed",
): string {
  const [page, section] = place.split("#");
  return `${page}?${SIGN_IN_FAILED}=${how}${section ? `#${section}` : ""}`;
}
