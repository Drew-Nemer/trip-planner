import { readStored, store } from "@/features/navigation/storage";
import { type Guide, HOW_TOS, TOUR } from "./guides";

/**
 * Without a signal the app opens another page by loading its saved copy, and
 * whatever was on screen goes with the page that is left. So a step that takes
 * someone to another page notes itself down first, and the next page goes on
 * with it.
 */
const STORAGE_KEY = "guide-moving";
/** A page that is loaded later than this was not opened by the step any more. */
const FRESH_MS = 20_000;

export type Run = { guide: Guide; index: number };

/** `href` is where the step goes, so that no other page picks it up. */
export function noteMove({ guide, index }: Run, href: string) {
  const [to] = href.split("?");
  store(
    "sessionStorage",
    STORAGE_KEY,
    JSON.stringify({ id: guide.id, index, to, at: Date.now() }),
  );
}

export const forgetMove = () => store("sessionStorage", STORAGE_KEY, "");

/**
 * The step that was on its way to this page. It stays noted, because that page
 * may at once load another: Outfits does on a computer, to open a look.
 */
export function movedHere(): Run | null {
  const text = readStored("sessionStorage", STORAGE_KEY);
  return text ? readMove(text, window.location.pathname, Date.now()) : null;
}

export function readMove(text: string, here: string, now: number): Run | null {
  try {
    const { id, index, to, at } = JSON.parse(text);
    if (to !== here || !(now - at < FRESH_MS)) return null;
    const guide = [TOUR, ...HOW_TOS].find((one) => one.id === id);
    return guide?.steps[index] ? { guide, index } : null;
  } catch {
    // Kept by another version of the app, or changed by hand.
    return null;
  }
}
