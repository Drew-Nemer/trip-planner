import "server-only";
import { db } from "@/lib/db";

/** Longer than this, and whoever is waiting matters more than the copy. */
const PATIENCE_MS = 3000;

/**
 * Keeps a copy of the household and says whether there is one now. Whatever
 * goes wrong here is only written to the log: a copy never stops the page or
 * the change it belongs to.
 */
export async function keepCopy(
  spaceKey: string,
  reason: string,
): Promise<boolean> {
  try {
    const { error } = await db(spaceKey)
      .rpc("take_snapshot", { reason })
      .abortSignal(AbortSignal.timeout(PATIENCE_MS));
    if (!error) return true;
    console.error("No copy was kept:", error.message);
  } catch (fault) {
    console.error("No copy was kept:", fault);
  }
  return false;
}

/** How long a household is left alone after a copy that failed. */
const PAUSE_MS = 10 * 60_000;

/** When this server asks for each household's next copy. */
const nextCopy = new Map<string, number>();

/**
 * Whether it is time for a copy, as far as this server knows. The database
 * has the last word; this spares asking it again on every page.
 */
export const isCopyDue = (spaceKey: string) =>
  Date.now() >= (nextCopy.get(spaceKey) ?? 0);

/** One copy a day. One that failed is tried again a little later. */
export async function keepDailyCopy(spaceKey: string) {
  // Noted first, so that pages opened together ask only once.
  nextCopy.set(spaceKey, Date.now() + PAUSE_MS);
  if (await keepCopy(spaceKey, "daily")) {
    nextCopy.set(spaceKey, new Date().setUTCHours(24, 0, 0, 0));
  }
}
