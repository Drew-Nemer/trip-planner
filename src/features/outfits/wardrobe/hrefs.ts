import { routes } from "@/lib/routes";

/** Everybody's looks at once, side by side in the carousel. */
export const EVERYONE = "all";

/**
 * The wardrobe's address, for a person and a day. Every day is said out loud:
 * without it, a computer opens the dressing room with the next look.
 */
export function shelvesHref(
  spaceKey: string,
  tripId: string,
  to: { who?: string | null; day?: string | null },
): string {
  const query = new URLSearchParams();
  if (to.who) query.set("who", to.who);
  if (to.day) query.set("day", to.day);
  else query.set("days", "all");
  return `${routes.outfits(spaceKey, tripId)}?${query}`;
}

/** One look at a time, in the place it is worn. `at` is a plan or a look. */
export function carouselHref(
  spaceKey: string,
  tripId: string,
  to: { who?: string | null; at?: string | null },
): string {
  const query = new URLSearchParams({ view: "carousel" });
  if (to.who) query.set("who", to.who);
  if (to.at) query.set("at", to.at);
  return `${routes.outfits(spaceKey, tripId)}?${query}`;
}
