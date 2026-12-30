/** What the add panel says about where a plan is, and what it offers for it. */
import { type KnownPlace, readPlace } from "@/features/places/known";
import { modeOf, TRAVEL_MODES } from "@/features/travel/modes";
import { CHECKING_OUT, type Draft } from "./draft";

/** A train has two places, which the opened plan asks for. */
export function hasOnePlace({ category, title, travelMode, goesTo }: Draft) {
  if (category !== "travel" || goesTo) return true;
  const mode = modeOf({ title, travel_mode: travelMode });
  return mode === null || TRAVEL_MODES[mode].ownPace;
}

/** "Doc Ponds", "Pine Lodge", or null for a place that is still open. */
export function placeName(
  { place, goesTo }: Pick<Draft, "place" | "goesTo">,
  places: KnownPlace[],
): string | null {
  if (goesTo) {
    const known = places.find(({ kind }) => kind === goesTo)?.name;
    return known ?? (goesTo === "home" ? "Home" : "Where you’re staying");
  }
  return place?.choice.location?.split(",")[0].trim() || null;
}

/** Dictation writes "Mapleridge" for "Maple Ridge", which is the same place. */
const letters = (name: string) =>
  name
    .toLowerCase()
    .replace(/^the\s+/, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");

/** Where they sleep, for a plan that calls it by its name. */
export function stayNamed(
  draft: Draft,
  places: KnownPlace[],
): KnownPlace | null {
  if (draft.category === "lodging" || draft.place || draft.goesTo) return null;
  const name = placeInName(draft);
  const stay = name ? places.find(({ kind }) => kind === "stay") : null;
  return stay && name && letters(stay.name) === letters(name) ? stay : null;
}

/**
 * The name to look for on the map, so that nobody types it twice: "Doc Ponds"
 * for "Dinner at Doc Ponds" and for "Doc Ponds". Null for "Ice skating".
 */
export function placeInName({
  title,
  category,
}: Pick<Draft, "title" | "category">): string | null {
  if (readPlace(title) || CHECKING_OUT.test(title)) return null;
  const [, at] = title.match(/\s(?:at|in|to)\s+(?:the\s+)?(.{3,})$/i) ?? [];
  // "Dinner at a cute pub" is still open where.
  if (at) return /^(?:an?|some|somewhere|someplace)\b/i.test(at) ? null : at;
  const isName = /^\p{Lu}\S*(?:\s+\S+)*\s+\p{Lu}/u.test(title);
  return category === "lodging" || isName ? title : null;
}
