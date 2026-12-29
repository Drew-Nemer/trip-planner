import { routes } from "@/lib/routes";

/** Everybody's looks at once, side by side in the carousel. */
export const EVERYONE = "all";

/** What a look on its shelf goes by after the #, or a plan without one. */
export const standId = (of: { look?: string | null; plan?: string }) =>
  of.look ? `outfit-${of.look}` : `plan-${of.plan}`;

/**
 * The wardrobe's address, for a person and a day. Every day is said out loud:
 * without it, a computer opens the dressing room with the next look. `at` is
 * the look, the plan or the day she comes from, to go back to from here.
 */
export function shelvesHref(
  spaceKey: string,
  tripId: string,
  to: {
    who?: string | null;
    day?: string | null;
    at?: string | null;
    /** The `standId` it opens at. */
    stand?: string;
  },
): string {
  const query = new URLSearchParams();
  if (to.who) query.set("who", to.who);
  if (to.day) query.set("day", to.day);
  else query.set("days", "all");
  if (to.at) query.set("at", to.at);
  const stand = to.stand ? `#${to.stand}` : "";
  return `${routes.outfits(spaceKey, tripId)}?${query}${stand}`;
}

/** One look at a time, where it is worn. `at` is a look, a plan or a day. */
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
