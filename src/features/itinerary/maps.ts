import type { Activity } from "@/lib/database.types";
import { stayName } from "./days";

export function mapLink(query: string): string {
  const params = new URLSearchParams({ api: "1", query });
  return `https://www.google.com/maps/search/?${params}`;
}

export function directionsLink(from: string, to: string): string {
  const params = new URLSearchParams({
    api: "1",
    origin: from,
    destination: to,
  });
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
  if (!town || !PLACED.has(activity.category)) return null;
  return `${venue(activity.title)}, ${town}`;
}

const NOT_A_NAME =
  /^(\d{1,2}(:\d\d)?\s*([ap]\.?m\.?)?|noon|midnight|lodge|hotel|inn|motel|resort|cabin|chalet|condo|airbnb|rental|house|home|apartment|room|place|pool|spa|gym|bar|pub|restaurant|cafe|café|mountain|beach|lake|park|trail|airport|station|store|shop|market|mall|town|village|bridge|covered bridge)$/i;

/**
 * What to look a plan up as when its position has to be right, as it does
 * for a drive time. Stricter than `mapQuery`: an address, a stay, or a title
 * that names where ("Dinner at Hen of the Wood"). A bare "Dinner" or "Movie
 * night" has no place yet, and a guessed pin would give a wrong leave-by time.
 */
export function placeQuery(
  activity: Pick<Activity, "title" | "location" | "category">,
  town?: string,
): string | null {
  if (activity.location) return mapQuery(activity, town);
  if (!town) return null;
  if (activity.category === "lodging") return mapQuery(activity, town);
  const named = /\s(?:at|@)\s+(?:the\s+|our\s+)?(\S.*?)\??$/i.exec(
    activity.title,
  )?.[1];
  // "Spa at 4" names a time and "Lunch at the lodge" names no lodge in
  // particular; a search would still pin both somewhere.
  if (!named || NOT_A_NAME.test(named)) return null;
  return `${named}, ${town}`;
}
