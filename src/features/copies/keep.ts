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

/** The households this server has already seen today. */
let day = "";
const seen = new Set<string>();

/**
 * One copy a day, the first time a household is opened. The database is the
 * one that knows whether there is one; this only spares it being asked again
 * on every page.
 */
export async function keepDailyCopy(spaceKey: string) {
  const today = new Date().toISOString().slice(0, 10);
  if (day !== today) {
    day = today;
    seen.clear();
  }
  if (seen.has(spaceKey)) return;
  seen.add(spaceKey);
  await keepCopy(spaceKey, "daily");
}
