import { routes, spaceKeyIn } from "@/lib/routes";

/** Where Google sends people back to once they have signed in. */
export const SIGN_IN_PATH = "/auth/callback";

/** The cookie that holds the space being saved while its owner signs in. */
export const PENDING_SPACE = "space-to-save";

/** The cookie that holds what this device started before its first sign-in. */
export const OWN_SPACES = "own-spaces";

/** Added to an address when signing in did not finish, so the page can say. */
export const SIGN_IN_FAILED = "sign-in";

/** Added to the start page's address after signing out, so it can say so. */
export const SIGNED_OUT = "signed-out";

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

/** An address with the notice that signing in did not finish. */
export function signInFailedAt(place: string): string {
  const [page, section] = place.split("#");
  return `${page}?${SIGN_IN_FAILED}=failed${section ? `#${section}` : ""}`;
}
