import type { PlanPhoto } from "./database.types";
/** The first-time steps, in order. */
export const WELCOME_STEPS = ["you", "along", "trip"] as const;
export type WelcomeStep = (typeof WELCOME_STEPS)[number];

/** Which trip a page was opened from, so that it can offer the way back. */
const fromTrip = (from?: { tripId?: string }) =>
  from?.tripId ? `?${new URLSearchParams({ trip: from.tripId })}` : "";

/** Every in-app URL is built here, so the shape of a link is decided in one place. */
export const routes = {
  space: (spaceKey: string) => `/s/${spaceKey}`,
  newTrip: (spaceKey: string, from?: { tripId?: string }) =>
    `/s/${spaceKey}/new${fromTrip(from)}`,
  /** The trips, right after one of them was deleted: they offer Undo. */
  deleted: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}?deleted=${tripId}`,
  /** The first-time steps, one question each. */
  welcome: (spaceKey: string, step: WelcomeStep = "you") =>
    `/s/${spaceKey}/welcome${step === "you" ? "" : `?step=${step}`}`,
  /**
   * What the household reuses on every trip: its people, bags and pets.
   * Opened from inside a trip, it remembers which, to offer the way back.
   */
  profile: (spaceKey: string, from?: { tripId?: string }) =>
    `/s/${spaceKey}/profile${fromTrip(from)}`,
  /** One person of the household, on a screen of their own. */
  person: (spaceKey: string, personId: string, from?: { tripId?: string }) =>
    `/s/${spaceKey}/profile/${personId}${fromTrip(from)}`,
  /** The kept copies of the household, to bring a deleted trip back from. */
  copies: (spaceKey: string) => `/s/${spaceKey}/copies`,
  /** Everything in the household as one file. Never kept offline. */
  copyFile: (spaceKey: string) => `/s/${spaceKey}/copies/file`,
  manifest: (spaceKey: string) => `/s/${spaceKey}/manifest.webmanifest`,
  /**
   * What an invite opens: the trip, and "Which one is you?". It can say who
   * sent it and who it is for, by their ids. It lies outside the trip, so
   * that the trip's bars are not around the question.
   */
  join: (
    spaceKey: string,
    tripId: string,
    { by, to }: { by?: string; to?: string } = {},
  ) => {
    const query = new URLSearchParams();
    if (by) query.set("by", by);
    if (to) query.set("to", to);
    return `/s/${spaceKey}/join/${tripId}${query.size > 0 ? `?${query}` : ""}`;
  },
  /** Who is coming on a trip, where people are added and sent the link. */
  coming: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/coming/${tripId}`,
  /** The day-by-day plan. */
  trip: (spaceKey: string, tripId: string) => `/s/${spaceKey}/t/${tripId}`,
  /** The plan as a calendar: hours down, plans beside what is worn for them. */
  schedule: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/schedule`,
  /** The whole trip as a path through its landscape, one card for each plan. */
  board: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/board`,
  /** The same trip on a real map: where everything is, and the way between. */
  map: (spaceKey: string, tripId: string) => `/s/${spaceKey}/t/${tripId}/map`,
  /** Where the map asks for the shapes of its roads. Never kept offline. */
  roads: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/roads`,
  /** One day of it, with her dressed for a plan. */
  boardDay: (spaceKey: string, tripId: string, day: string) =>
    `/s/${spaceKey}/t/${tripId}/board/${day}`,
  /** A trip's home: the big picture, and today while the trip is on. */
  /** Everything booked for the trip, and what still isn't. */
  bookings: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/bookings`,
  packing: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/packing`,
  /**
   * The last look round before leaving a place, for one day of leaving or
   * the next one. Opened from the bag, it goes back there.
   */
  leaving: (
    spaceKey: string,
    tripId: string,
    { day, from }: { day?: string; from?: "packing" } = {},
  ) => {
    const query = new URLSearchParams();
    if (day) query.set("day", day);
    if (from) query.set("from", from);
    const options = query.size > 0 ? `?${query}` : "";
    return `/s/${spaceKey}/t/${tripId}/leaving${options}`;
  },
  outfits: (spaceKey: string, tripId: string) =>
    `/s/${spaceKey}/t/${tripId}/outfits`,
  /** Outfits, with one look on the stage to be dressed. */
  outfit: (spaceKey: string, tripId: string, outfitId: string) =>
    `/s/${spaceKey}/t/${tripId}/outfits?look=${outfitId}`,
  /** The same, with a plan it is worn to open over it. */
  outfitsPlan: (
    spaceKey: string,
    tripId: string,
    { outfitId, planId }: { outfitId: string; planId: string },
  ) => `/s/${spaceKey}/t/${tripId}/outfits?look=${outfitId}&plan=${planId}`,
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

/** The page a pasted link leads to: an invite's own trip, or all the trips. */
export function pageIn(text: string): string | null {
  const spaceKey = spaceKeyIn(text);
  if (!spaceKey) return null;
  const [, tripId, query] =
    /\/join\/([0-9a-f-]{36})(?:\?(\S*))?/i.exec(text) ?? [];
  if (!tripId) return routes.space(spaceKey);
  const said = new URLSearchParams(query);
  const person = (name: string) =>
    /^[0-9a-f-]{36}$/i.exec(said.get(name) ?? "")?.[0];
  return routes.join(spaceKey, tripId, {
    by: person("by"),
    to: person("to"),
  });
}
