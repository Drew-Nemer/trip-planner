/**
 * The standard parts of a trip, which are called the same each time they are
 * told: "go to bed", "bed by 10" and "lights out" are all "Sleep". She needn't
 * add them, and when she says one it is no odd plan either.
 */
import type { ActivityCategory } from "@/lib/database.types";

type Part = {
  title: string;
  category: ActivityCategory;
  /** What was said on top of it: "of the hotel". */
  aside?: string;
};

const NIGHT =
  /^(?:(?:go(?:ing)?|get(?:ting)?|be|head(?:ing)?) (?:back )?(?:to |in )?(?:bed|sleep)|bed(?:time)?|bed time|sleep|lights out|turn(?:ing)? in)(?: (early|late|for the night))?$/i;

const BAGS =
  "(?:(?:up|(?:all )?(?:of )?(?:my|our|the)?) ?)?(?:bags?|suitcases?|luggage|things|stuff|clothes|everything)";
/** "Pack my bags", and never "pack my boots", which are for the list. */
const PACKING = new RegExp(
  `^(?:(?:finish|start|do(?: the)?|get)\\s+)?(?:some\\s+)?pack(?:ing)?(?:\\s+${BAGS})?(?:\\s+(for .*))?$`,
  "i",
);

/** What a place to sleep is called when it has no name. */
export const HOTEL =
  "(?:hotel|lodge|inn|resort|cabin|motel|hostel|airbnb|room|house|condo|chalet|cottage)";
const ANY_STAY = new RegExp(`^(?:(?:the|our|my) )?${HOTEL}$`, "i");
const LEAVES_STAY = /^check(?:ing)?[\s-]*out(?:\s+(?:of|from|at)\s+(.+))?$/i;
const REACHES_STAY = new RegExp(
  `^check(?:ing)?[\\s-]*in(?:(?:to)?\\s+(?:(?:to|at)\\s+)?(?:the|our|my)\\s+${HOTEL})?$`,
  "i",
);

const HOME =
  /^(?:go(?:ing)?|head(?:ing)?|travel(?:ing)?|leav(?:e|ing)(?: for)?) (?:back )?home$/i;
const FLYING = /^fly(?:ing)? (home|(?:back )?to .+)$/i;
/** On the way to a town or a station. "Go to the spa" is not about the way. */
const ON_THE_WAY =
  /^(?:(?:leav(?:e|ing)|tak(?:e|ing) off|set(?:ting)? (?:off|out)|depart(?:ing)?) (?:for|to)|travel(?:ing)? (?:up |down |back )?to|(?:go(?:ing)?|get(?:ting)?|head(?:ing)?) to(?= (?:the |our )?(?:airport|train station|bus station|station|ferry terminal|terminal)\b)) (.+)$/i;

/** The standard part these words are, or null for a plan of its own. */
export function standardPart(said: string): Part | null {
  const night = said.match(NIGHT);
  if (night) {
    return { title: "Sleep", category: "downtime", aside: night[1] };
  }
  const packing = said.match(PACKING);
  if (packing) {
    return { title: "Packing", category: "downtime", aside: packing[1] };
  }
  const out = said.match(LEAVES_STAY);
  if (out) {
    return {
      title: "Check out",
      category: "lodging",
      aside: ANY_STAY.test(out[1] ?? "") ? undefined : out[1],
    };
  }
  if (REACHES_STAY.test(said))
    return { title: "Check in", category: "lodging" };
  // "Leave home" is where the trip starts, and not the way back.
  if (HOME.test(said) && !/^leav(?:e|ing) home$/i.test(said)) {
    return { title: "Travel home", category: "travel" };
  }
  const [, flight] = said.match(FLYING) ?? [];
  if (flight) return { title: `Flight ${flight}`, category: "travel" };
  const [, there] = said.match(ON_THE_WAY) ?? [];
  if (there) return { title: `Travel to ${there}`, category: "travel" };
  if (/^(?:leav(?:e|ing)|depart(?:ing|ure)?)(?: home)?$/i.test(said)) {
    return {
      title: /home$/i.test(said) ? "Leave home" : "Leave",
      category: "travel",
    };
  }
  return null;
}

/** Says nothing about too many things: "Visit the town" stays as it is. */
const TOO_LITTLE =
  /^(?:(?:the|a|an|our|my)\s+)?(?:town|city|village|area|place|store|shops?|property|grounds|neighbou?rhood|house|kids?|child(?:ren)?|baby|dogs?|cats?|time|weather|doctor|dentist|vet|(?:my|our) .+)$/i;
/** What is done with a thing or a place, which its own name says as well. */
const LOOKS =
  /^(?:(?:visit|explor)(?:e|ing)?|(?:see(?:ing)?|watch(?:ing)?)(?= (?:the|a|an|some|our)\b)|check(?:ing)? out(?= (?:the|a|an|some|this|that)\b)|listen(?:ing)? to|try(?:ing)?(?: out)?(?= (?:the|a|an|some)\b)|(?:relax|soak|sit|chill|hang out)(?:ing)? in(?= the (?:hot tub|sauna|pool|spa|jacuzzi)\b)|(?:go|going|head|heading|get|walk) (?:over |out |down |up )?to) (.+)$/i;
/** One word with a capital may be a town or a friend: "Visit Jenna". */
const JUST_A_NAME = /^\p{Lu}[\p{L}'-]*(?<!'s)$/u;
const PLAYS = /^play(?:ing)? (?!with\b|in\b|at\b|outside\b|on\b)(\S+ \S.*)$/i;

const EXPLORES = /^explor(?:e|ing) (?:around )?(\S.*)$/i;
const TOWN =
  /^(?:the )?(?:old |historic )?(?:town|city|village|area|neighbou?rhood|streets|harbou?r|port)$/i;
const DOWNTOWN = /^(?:down|up|mid)town$/i;

/** "Explore Burlington": a town alone does not say what they do there. */
function sightseeing(said: string): string | null {
  const [, where = ""] = said.match(EXPLORES) ?? [];
  if (DOWNTOWN.test(where)) return `Sightseeing ${where.toLowerCase()}`;
  const isTown = TOWN.test(where) || JUST_A_NAME.test(where);
  return isTown ? `Sightseeing in ${where}` : null;
}

/** "Visit the cheese factory" is the cheese factory. Null for all else. */
export function lookedAt(said: string): string | null {
  const town = sightseeing(said);
  if (town) return town;
  const thing = said.match(LOOKS)?.[1] ?? said.match(PLAYS)?.[1];
  if (!thing || TOO_LITTLE.test(thing) || JUST_A_NAME.test(thing)) return null;
  if (/^explor/i.test(said) && !/\s/.test(thing)) return null;
  return thing;
}

const EATS =
  /^(?:(?:go(?:ing)?|let's) )?(?:eat(?:ing)?(?: out)?|(?:get|grab|have)(?:ting|bing|ing)? (?:a bite|(?:some )?food|something|a meal)(?: to eat)?) (at|in) (.+)$/i;

/** "A table for two at The Barn". A pool table is another thing. */
const TABLE = /^(?:an? |the |our )?table(?: for \S+)? (at|in) (.+)$/i;

/** What is eaten at an hour, where the hour alone says it. */
export function mealAt(minutes: number | null): string | null {
  if (minutes === null) return null;
  if (minutes < 11 * 60) return "Breakfast";
  if (minutes < 15 * 60) return "Lunch";
  return minutes < 17 * 60 ? null : "Dinner";
}

/**
 * "Eat at The Barn" is the meal of its hour, and "Meal" while it has none.
 * "A table at The Barn" says as much.
 */
export function eatenAt(said: string, minutes: number | null): string | null {
  const [, on, there] = said.match(TABLE) ?? [];
  if (there) return `${mealAt(minutes) ?? "Table"} ${on} ${there}`;
  const [, at, where] = said.match(EATS) ?? [];
  return where ? `${mealAt(minutes) ?? "Meal"} ${at} ${where}` : null;
}
