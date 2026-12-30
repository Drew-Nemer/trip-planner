import { readStored, store } from "@/features/navigation/storage";
import type { PackingItem } from "@/lib/database.types";

/** What was in a bag when it was left at home. */
export type LeftIn = {
  things: Pick<PackingItem, "id" | "pocket">[];
  /** The small bags that lay in it. */
  bags: string[];
  /** The bag its things went to instead, or null when they are in none. */
  fellTo: string | null;
};

const at = (tripId: string, bagId: string) => `left-home:${tripId}:${bagId}`;

/**
 * Remembers it on this phone, so that a bag she brings after all has its
 * things in it again, long after the Undo is gone.
 */
export const noteLeftHome = (tripId: string, bagId: string, held: LeftIn) =>
  store("localStorage", at(tripId, bagId), JSON.stringify(held));

/** What to put back in a bag that comes along after all. */
export function whatWasIn(tripId: string, bagId: string): LeftIn | undefined {
  try {
    const kept = readStored("localStorage", at(tripId, bagId));
    return kept ? JSON.parse(kept) : undefined;
  } catch {
    return undefined;
  }
}
