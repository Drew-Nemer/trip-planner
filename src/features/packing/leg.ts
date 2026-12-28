import type { PackingItem, Trip } from "@/lib/database.types";

/**
 * A trip is packed twice: for the way out, and again to go home. Each has its
 * own ticks, so the second never clears the first. Which one the household is
 * on is kept on the trip, so everyone sees the same list.
 */
export const LEGS = ["out", "home"] as const;
export type Leg = (typeof LEGS)[number];

export function legOf(trip: Pick<Trip, "repacking_since">): Leg {
  return trip.repacking_since ? "home" : "out";
}

/**
 * The same things with `packed` saying whether each is in for this leg, so
 * the counts, filters and rows need not know there are two sets of ticks.
 */
export function forLeg<
  Item extends Pick<PackingItem, "packed"> & Partial<Pick<PackingItem, "home">>,
>(items: Item[], leg: Leg): Item[] {
  if (leg === "out") return items;
  return items.map((item) => ({ ...item, packed: Boolean(item.home) }));
}

/** What to save when a thing is ticked, or unticked, for a leg. */
export function tickFor(leg: Leg, packed: boolean) {
  const at = packed ? new Date().toISOString() : null;
  return leg === "home"
    ? { home: packed ? ("packed" as const) : null, home_at: at }
    : { packed, packed_at: at };
}

/**
 * True for a thing on the going home list that was on the list for the way
 * out and never ticked, so it may not have come at all.
 */
export function mayBeAtHome(
  item: Pick<PackingItem, "packed" | "created_at">,
  trip: Pick<Trip, "repacking_since">,
): boolean {
  return (
    trip.repacking_since !== null &&
    !item.packed &&
    Date.parse(item.created_at) < Date.parse(trip.repacking_since)
  );
}
