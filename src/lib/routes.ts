import type { PlanPhoto } from "./database.types";

/** Every in-app URL is built here, so the shape of a link is decided in one place. */
export const routes = {
  space: (spaceKey: string) => `/s/${spaceKey}`,
  /**
   * What the household reuses on every trip: its people, bags and pets.
   * Opened from inside a trip, it remembers which, to offer the way back.
   */
  profile: (spaceKey: string, from?: { tripId?: string; who?: string }) => {
    const query = new URLSearchParams();
    if (from?.who) query.set("who", from.who);
    if (from?.tripId) query.set("trip", from.tripId);
    const options = query.size > 0 ? `?${query}` : "";
    return `/s/${spaceKey}/profile${options}`;
  },
  manifest: (spaceKey: string) => `/s/${spaceKey}/manifest.webmanifest`,
  /** The day-by-day plan. */
  trip: (spaceKey: string, tripId: string) => `/s/${spaceKey}/t/${tripId}`,
  /** The plan as a calendar: hours down, plans beside what is worn for them. */
  schedule: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/schedule`,
  /** The whole trip as a path through its landscape, one card for each plan. */
  board: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/board`,
  /** One day of it, with her dressed for a plan. */
  boardDay: (spaceKey: string, tripId: string, day: string) =>
    `/s/${spaceKey}/t/${tripId}/board/${day}`,
  /** A trip's home: the big picture, and today while the trip is on. */
  overview: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/overview`,
  /** Everything booked for the trip, and what still isn't. */
  bookings: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/bookings`,
  packing: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/packing`,
  outfits: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/outfits`,
  /** Outfits, with one look on the stage to be dressed. */
  outfit: (spaceKey: string, tripId: string, outfitId: string) =>
    `/s/${spaceKey}/t/${tripId}/outfits?look=${outfitId}`,
  calendar: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/calendar.ics`,
  /**
   * One plan's photo, or the picture of its ticket. `version` changes with the picture, so a browser can
   * keep each one for good.
   */
  photo: (
    spaceKey: string,
    tripId: string,
    planId: string,
    kind: PlanPhoto["kind"],
    version: number,
  ) => `/s/${spaceKey}/t/${tripId}/photos/${planId}/${kind}?v=${version}`,
  todos: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/todos`,
  /** Who looks after the pets, and what they need, for this trip. */
  pets: (spaceKey: string, tripId: string) => `/s/${spaceKey}/t/${tripId}/pets`,
};

/** The key inside a pasted invite link, or the key on its own. */
export function spaceKeyIn(text: string): string | null {
  const pasted = text.trim();
  const fromLink = /\/s\/([\w-]{32,})/.exec(pasted)?.[1];
  return fromLink ?? (/^[\w-]{32,}$/.test(pasted) ? pasted : null);
}
