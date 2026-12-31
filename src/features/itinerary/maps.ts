import type { Activity, TravelMode } from "@/lib/database.types";
import { stayName } from "./days";

export function mapLink(query: string): string {
  const params = new URLSearchParams({ api: "1", query });
  return `https://www.google.com/maps/search/?${params}`;
}

/** The way of going as Google Maps knows it. A flight is not one of its own. */
const MAPS_MODE: Record<TravelMode, string | null> = {
  drive: "driving",
  ride: "driving",
  shuttle: "driving",
  bus: "transit",
  train: "transit",
  ferry: "transit",
  walk: "walking",
  plane: null,
};

/**
 * Directions the way they are going, or the map's own pick where nobody said.
 * Without `from` they start wherever the device is.
 */
export function directionsLink(
  from: string | null,
  to: string,
  mode?: TravelMode,
): string {
  const params = new URLSearchParams({ api: "1", destination: to });
  if (from) params.set("origin", from);
  const travelmode = mode && MAPS_MODE[mode];
  if (travelmode) params.set("travelmode", travelmode);
  return `https://www.google.com/maps/dir/?${params}`;
}

/** Kinds of plan that happen at a place worth looking up. */
const PLACED = new Set<Activity["category"]>([
  "food",
  "lodging",
  "activity",
  "photo",
]);

/** "Dinner at Harrison's?" is looked up as "Harrison's". */
function venue(title: string): string {
  const name = stayName(title)
    .replace(
      /^(breakfast|brunch|lunch|dinner|drinks|cocktails|coffee|photos?)\s+(at|@)\s+(the\s+)?/i,
      "",
    )
    .replace(/\?+$/, "")
    .trim();
  return name || title;
}

/**
 * A name that says which town it is in, split in two: "Shelburne Museum in
 * Shelburne, VT" is the Shelburne Museum, in Shelburne, VT. The town needs
 * its capital and its state or country, so "Dinner in bed" is left alone.
 */
function townInName(title: string): { name: string; town: string } | null {
  const [, name, town] =
    /^(.*\S)\s+in\s+(\p{Lu}[^,]*,\s*(?:[A-Za-z]{2}|\p{Lu}[^,]*?))\??$/u.exec(
      title.trim(),
    ) ?? [];
  return name && town ? { name, town } : null;
}

/**
 * What to search the map for to find a plan. An address is used as typed,
 * with the town added when it names none. A plan with no address is looked
 * up by name in the town the trip is in that day, so every dinner and sight
 * gets a map link without anyone typing an address.
 */
export function mapQuery(
  activity: Pick<Activity, "title" | "location" | "category">,
  town?: string,
): string | null {
  if (activity.location) {
    return town && !activity.location.includes(",")
      ? `${activity.location}, ${town}`
      : activity.location;
  }
  if (!PLACED.has(activity.category)) return null;
  const said = townInName(activity.title);
  if (said) return `${venue(said.name)}, ${said.town}`;
  return town ? `${venue(activity.title)}, ${town}` : null;
}

const NOT_A_NAME =
  /^(\d{1,2}(:\d\d)?\s*([ap]\.?m\.?)?|noon|midnight|place to stay|lodging|accommodation|lodge|hotel|inn|motel|hostel|b&b|bed (?:and|&) breakfast|resort|cabin|chalet|cottage|villa|condo|airbnb|(?:vacation )?rental|house|home|apartment|room|place|pool|spa|gym|bar|pub|restaurant|cafe|café|mountain|beach|lake|park|trail|airport|station|store|shop|market|mall|town|village|bridge|covered bridge)$/i;

/** "Check in at the hotel" says that they sleep somewhere, but not where. */
function isNamedStay(title: string): boolean {
  const name = title
    .trim()
    .replace(/\?+$/, "")
    .replace(/[\s-]*\bcheck(ing)?[\s-]?in$/i, "")
    .replace(/^(check(ing)?[\s-]?in(to)?|stay(ing)?|sleep(ing)?)\b\s*/i, "")
    .replace(/^(at|to|in)\b\s*/i, "")
    .replace(/^(the|our|my|a|an)\b\s*/i, "");
  return name !== "" && !NOT_A_NAME.test(name);
}

/**
 * What to look a plan up as when its position has to be right, as it does
 * for a drive time. Stricter than `mapQuery`: an address, a stay with a name,
 * or a title that names where ("Dinner at Hen of the Wood", "Shelburne Museum in
 * Shelburne, VT"). A bare "Dinner" or "Movie night" has no place yet, and a
 * guessed pin would give a wrong leave-by time.
 */
export function placeQuery(
  activity: Pick<Activity, "title" | "location" | "category">,
  town?: string,
): string | null {
  if (activity.location) return mapQuery(activity, town);
  const said = townInName(activity.title);
  if (activity.category === "lodging") {
    // Some hotel of the state would do for the map, far from everything else.
    return isNamedStay(said?.name ?? activity.title)
      ? mapQuery(activity, town)
      : null;
  }
  const near = said?.town ?? town;
  if (!near) return null;
  const title = said?.name ?? activity.title;
  const named =
    /\s(?:at|@)\s+(?:the\s+|our\s+)?(\S.*?)\??$/i.exec(title)?.[1] ??
    // Without "at", only a name of its own will do: "Shelburne Museum" is
    // one, "Dinner" and "Ice skating" are not.
    (said && /^\p{Lu}.*\s\S*\p{Lu}/u.test(title) ? title : null);
  // "Spa at 4" names a time and "Lunch at the lodge" names no lodge in
  // particular; a search would still pin both somewhere.
  if (!named || NOT_A_NAME.test(named)) return null;
  return `${named}, ${near}`;
}
