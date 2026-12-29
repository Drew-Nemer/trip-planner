/**
 * The places nobody has to type again: where they are staying that night,
 * home, and every address already used on the trip.
 */
import { stayName, stayPhrase } from "@/features/itinerary/days";
import { sleepsIn, staysIn, wokeUpIn } from "@/features/travel/base";
import type { Activity } from "@/lib/database.types";

/** What picking a place changes about a plan. One of the two is null. */
export type PlaceChoice =
  | { goes_to: "stay" | "home"; location: null }
  | { goes_to: null; location: string };

export type KnownPlace = {
  kind: "stay" | "home" | "used";
  /** "Pine Lodge", "Home", "Hen of the Wood". */
  name: string;
  /** Its address, where that says more than the name. */
  detail: string | null;
  /** Hand this to `changePlan`, or save it with a new plan. */
  choice: PlaceChoice;
  /** The stay or plan it is known from, for its picture. */
  plan?: PlacedPlan;
};

export type PlacedPlan = Pick<Activity, "title" | "category" | "location">;

const pictured = ({ title, category, location }: Activity): PlacedPlan => ({
  title,
  category,
  location,
});

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/** The same address, whatever the capitals and spaces. */
const same = (location: string) =>
  location
    .toLowerCase()
    .replace(/[\s,.]+/g, " ")
    .trim();

/** "Hen of the Wood, 55 Main St, Stowe" starts with a name. "55 Main St" doesn't. */
function nameIn(location: string): string | null {
  const first = location.split(",")[0].trim();
  return first && !/^\d/.test(first) ? first : null;
}

function usedPlace(plan: Activity & { location: string }): KnownPlace {
  const { location } = plan;
  const name =
    plan.category === "lodging"
      ? stayName(plan.title)
      : (nameIn(location) ?? plan.title);
  const rest = location.startsWith(name)
    ? location.slice(name.length).replace(/^[\s,]+/, "")
    : location;
  return {
    kind: "used",
    name,
    detail: rest || null,
    choice: { goes_to: null, location },
    plan: pictured(plan),
  };
}

/**
 * Places to offer for a plan on a day, before anything is typed: that
 * night's stay, home, then the addresses of the trip, the nearest days
 * first. The stay and home are pointed to, so when their address changes
 * the plan follows.
 */
export function knownPlaces(
  plans: Activity[],
  day: string,
  home: string | null,
  /** The plan it is for, which doesn't need its own place offered. */
  forPlan?: string,
): KnownPlace[] {
  const stays = staysIn(plans);
  const stay = sleepsIn(stays, day) ?? wokeUpIn(stays, day);
  const places: KnownPlace[] = [];
  if (stay && stay.id !== forPlan) {
    places.push({
      kind: "stay",
      name: capital(stayPhrase(stay.title)),
      detail: stay.location,
      choice: { goes_to: "stay", location: null },
      plan: pictured(stay),
    });
  }
  if (home) {
    places.push({
      kind: "home",
      name: "Home",
      detail: home,
      choice: { goes_to: "home", location: null },
    });
  }
  const seen = new Set(
    [home, stay?.location].flatMap((one) => (one ? [same(one)] : [])),
  );
  const away = (plan: Activity) =>
    Math.abs(Date.parse(plan.day) - Date.parse(day));
  const used = plans
    .filter(
      (plan): plan is Activity & { location: string } =>
        plan.location !== null &&
        plan.goes_to === null &&
        plan.id !== forPlan &&
        plan.id !== stay?.id &&
        plan.status !== "skipped",
    )
    .sort((a, b) => away(a) - away(b));
  for (const plan of used) {
    if (seen.has(same(plan.location))) continue;
    seen.add(same(plan.location));
    places.push(usedPlace(plan));
  }
  return places;
}

const STAY =
  "(?:lodge|hotel|inn|motel|hostel|resort|cabin|chalet|cottage|condo|airbnb|rental|room|apartment|where (?:we|i|they|you)(?:['’]re| are|['’]m| am) staying)";
const BACK =
  /^(?:(?:let['’]?s\s+)?(?:go|get|going|head|heading|walk|drive|ride)\s+)?(?:back|return(?:ing)?)(?:\s+to)?\b\s*/i;
const TO_STAY = new RegExp(`^(?:the|our|my)?\\s*${STAY}$`, "i");
const AT_STAY = new RegExp(
  `\\b(?:at|in|to)\\s+(?:the|our|my)\\s+${STAY}$`,
  "i",
);
const TO_HOME =
  /^(?:(?:go|get|going|head|heading|drive)\s+)?(?:our\s+|my\s+)?home$/i;
const AT_HOME = /\b(?:at|back)\s+home$/i;

/**
 * The place a typed line means without naming an address: "back to the
 * hotel", "nap at the lodge", "return home". `back` is true when the line is
 * only the way there, and says nothing to do. Null for any other line, and
 * for a hotel with a name of its own, which may be another one.
 */
export function readPlace(
  words: string,
): { goes_to: "stay" | "home"; back: boolean } | null {
  const said = words.trim().replace(/[.!]+$/, "");
  // That is the stay itself.
  if (/^check(?:ing)?[\s-]*(?:in|out)\b/i.test(said)) return null;
  const rest = said.replace(BACK, "");
  const back = rest !== said;
  if (TO_HOME.test(rest)) return { goes_to: "home", back: true };
  if (back && TO_STAY.test(rest)) return { goes_to: "stay", back: true };
  if (AT_HOME.test(said)) return { goes_to: "home", back: false };
  // On its own "the lodge" is a place, as in a box that asks where.
  if (TO_STAY.test(said)) return { goes_to: "stay", back: false };
  if (AT_STAY.test(said)) return { goes_to: "stay", back: false };
  return null;
}
