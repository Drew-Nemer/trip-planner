/**
 * Where a plan without a place may be: "Ski lesson" is likely where they ski
 * already, and "Massage" at the hotel. Always a suggestion for somebody to
 * take, and never filled in: a wrong place gives a wrong time to leave.
 */
import { sleepsIn, stayAt, staysIn, wokeUpIn } from "@/features/travel/base";
import type { Activity, ActivityCategory } from "@/lib/database.types";
import { type PlaceKind, placeKind } from "./kinds";
import {
  type KnownPlace,
  knownPlaces,
  type PlacedPlan,
  readPlace,
} from "./known";
import { placesFor } from "./picking";
import type { PickedPlace } from "./use-places";

export type SuggestedPlace = {
  /** "Spruce Peak Ski School". */
  name: string;
  /** Why this one, in a few words: "About 2 miles from Pine Lodge". */
  detail: string;
  /** What taking it changes. */
  pick: PickedPlace;
  /** Set for a place the trip knows: what is there already. */
  plan?: PlacedPlan;
};

/** A plan as far as it is known while its place is looked for. */
export type Placeless = {
  title: string;
  category: ActivityCategory;
  day: string;
  /** When it starts, in minutes, or null when it has no hour. */
  at: number | null;
};

/** What to look for: a place by its name, or any of a kind. */
export type Wanted = { name: string } | { kind: PlaceKind };

/** What many places are called, so it names none of them. */
const COMMON = new Set(
  `the a an our my at in of and to for with first second last next early late
  big little fun free private group day days night evening morning afternoon
  lesson lessons class classes tour tours visit trip ticket tickets time session
  appointment reservation check hotel motel inn resort resorts lodge lodging
  hostel cabin chalet cottage condo airbnb vrbo rental apartment house room
  suite suites stay place spa restaurant cafe café bar pub grill diner store
  shop mountain mountains slopes lake park beach village town downtown center
  centre station airport museum breakfast brunch lunch dinner supper drinks
  cocktails coffee dessert party ski skiing skating snowboarding shopping
  massage facial movie show concert work school church home gate`.split(/\s+/),
);

const wordsOf = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f’']/g, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** The words that tell a place from others: "topnotch" of "Hotel Topnotch". */
const telling = (text: string) =>
  wordsOf(text).filter((word) => word.length > 1 && !COMMON.has(word));

/** True when a found place has every telling word of the name looked for. */
export function isNamed(found: string, name: string): boolean {
  const has = wordsOf(found);
  const asked = telling(name);
  return (
    asked.length > 0 &&
    asked.every((word) => has.some((one) => one.startsWith(word)))
  );
}

/** Every word with a capital but the small ones: "Hen of the Wood". */
const IS_NAME =
  /^\p{Lu}[\p{L}\p{N}'’&.-]*(?:\s+(?:of|the|and|de|la|le|du|&|\p{Lu}[\p{L}\p{N}'’&.-]*))*$/u;

/** These start something to do, and a person's name often follows. */
const TO_DO =
  /^(?:call|text|email|write|meet|see|tell|ask|thank|pick|drop|buy|get|bring|send|pack|wrap|wake|charge|feed|walk|help|visit with|facetime|zoom|birthday|happy)\b/i;

/** "Doc Ponds" of "Dinner at Doc Ponds". Null for "Lunch at the lodge". */
function nameIn(title: string, category: ActivityCategory): string | null {
  if (/\bcheck(?:ing)?[\s-]*(?:in|out)\b/i.test(title)) return null;
  const [, at] = /\s(?:at|@)\s+(?:the\s+)?(\S.*)$/i.exec(title) ?? [];
  const isName =
    category === "lodging" ||
    (/\s/.test(title) && IS_NAME.test(title) && !TO_DO.test(title));
  const name = at ?? (isName ? title : null);
  return name && telling(name).length > 0 && !/^\d/.test(name) ? name : null;
}

/** Null when the name says nothing of where it could be: "Call Mom". */
export function placeWanted({
  title,
  category,
}: Pick<Placeless, "title" | "category">): Wanted | null {
  if (category === "travel" || readPlace(title)) return null;
  const name = nameIn(title, category);
  if (name) return { name };
  const kind = placeKind(title, category);
  return kind && { kind };
}

/** Where they stay when the plan starts, or else that day. */
export function stayFor(plans: Activity[], { day, at }: Placeless) {
  const stays = staysIn(plans);
  return stayAt(stays, day, at) ?? sleepsIn(stays, day) ?? wokeUpIn(stays, day);
}

/** "About 2 miles from Pine Lodge". */
export function awayWords(km: number, from: string): string {
  const miles = Math.round(km * 0.621371);
  if (miles < 1) return `Less than a mile from ${from}`;
  return `About ${miles} ${miles === 1 ? "mile" : "miles"} from ${from}`;
}

const HOTEL =
  /\b(?:hotel|motel|inn|resorts?|lodge|suites|spa|marriott|hilton|hyatt|sheraton|westin|ritz|fairmont|wyndham|radisson|four seasons)\b/i;

const asSuggested = (
  { name, choice, plan }: KnownPlace,
  detail: string,
): SuggestedPlace => ({
  name,
  detail,
  plan,
  pick: { choice, says: choice.location ?? name },
});

/** What the trip itself says about it, without asking the map. */
export function placesOnTrip(
  plan: Placeless,
  plans: Activity[],
): SuggestedPlace[] {
  const wanted = placeWanted(plan);
  if (!wanted) return [];
  const isStay = plan.category === "lodging";
  const known = knownPlaces(plans, plan.day, null).filter(
    // A stay is itself where they stay.
    ({ kind }) => !isStay || kind === "used",
  );
  if ("name" in wanted) {
    return placesFor(wanted.name, known).map((place) =>
      asSuggested(
        place,
        place.kind === "stay"
          ? "Where you’re staying"
          : (place.detail ?? "On your trip already"),
      ),
    );
  }
  const { kind } = wanted;
  const alike = plans.filter(
    ({ title, category, location, goes_to, on_shelf }) =>
      // Nobody has every dinner at the same table.
      !kind.isTaste &&
      location !== null &&
      goes_to === null &&
      !on_shelf &&
      placeKind(title, category)?.key === kind.key,
  );
  const there = knownPlaces(alike, plan.day, null).map((place) => {
    const { location } = place.choice;
    const other = alike.find((one) => one.location === location);
    return asSuggested(place, other ? `Where ${other.title} is` : "");
  });
  const stay = stayFor(plans, plan);
  const own = known.find((place) => place.kind === "stay");
  const hasOne = kind.atHotel && own && stay && HOTEL.test(stay.title);
  return hasOne ? [...there, asSuggested(own, "Where you’re staying")] : there;
}
