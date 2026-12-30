import "server-only";
import { refresh as redraw } from "next/cache";

/**
 * Draws the page again after something was saved, as `refresh` of Next.js
 * does. That one throws once nobody waits for the answer any more, because
 * the app was closed in the middle of it. A list of plans is saved one after
 * the other, so whatever came after that was lost. With nobody there, there is
 * nothing to draw, and the saving goes on.
 */
export function refresh() {
  try {
    redraw();
  } catch {
    // It has no other reason to throw inside a server action.
  }
}
