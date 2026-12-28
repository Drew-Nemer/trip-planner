import { planKind } from "@/features/itinerary/kinds";
import { fileItem } from "@/features/packing/words";
import type {
  Activity,
  PackingCategory,
  TravelMode,
} from "@/lib/database.types";

/**
 * Says what a picture should show, from what a person typed. It knows no
 * files: a set of pictures is a plain list from subject to file, so the set
 * can change without touching this.
 *
 * Every answer is a short list, closest first ("ski", "snow", "outing"). A
 * set that has no skier shows its snow picture, and only a set with nothing
 * close shows none. Ask `pickPicture` for the first one a set has.
 */

/** What a plan's picture can show, and the wider subject to fall back to. */
const WIDER = {
  travel: null,
  plane: "travel",
  train: "travel",
  bus: "travel",
  shuttle: "bus",
  car: "travel",
  taxi: "car",
  ferry: "travel",
  walk: "travel",
  gondola: "travel",

  stay: null,
  hotel: "stay",
  house: "stay",
  cabin: "house",
  camping: "stay",

  meal: null,
  breakfast: "meal",
  coffee: "meal",
  lunch: "meal",
  dinner: "meal",
  drinks: "meal",

  outing: null,
  snow: "outing",
  ski: "snow",
  snowboard: "snow",
  skate: "snow",
  sled: "snow",
  spa: "outing",
  museum: "outing",
  show: "outing",
  shopping: "outing",
  tour: "outing",
  outdoors: "outing",
  hike: "outdoors",
  water: "outing",
  beach: "water",
  swim: "water",
  fire: "outing",

  rest: null,
  wake: null,
  sleep: "rest",
  ready: null,
  suitcase: null,
  photo: null,
  place: null,
} as const satisfies Record<string, string | null>;

export type PlanSubject = keyof typeof WIDER;

export const PLAN_SUBJECTS = Object.keys(WIDER) as PlanSubject[];

/** The subject itself, then each wider one. */
function widening(subject: PlanSubject): PlanSubject[] {
  const list: PlanSubject[] = [];
  let next: PlanSubject | null = subject;
  while (next) {
    list.push(next);
    next = WIDER[next];
  }
  return list;
}

/** Whole words, singular or plural. */
const says = (words: string) => new RegExp(`\\b(?:${words})s?\\b`, "i");

/** The widest subject for each category, when the name says no more. */
const BY_CATEGORY: Record<Activity["category"], PlanSubject> = {
  travel: "travel",
  lodging: "stay",
  food: "meal",
  activity: "outing",
  photo: "photo",
  downtime: "rest",
  other: "place",
};

/** The app already reads a plan's kind from its name; start from that word. */
const BY_KIND: Record<string, PlanSubject> = {
  Flight: "plane",
  Train: "train",
  Shuttle: "shuttle",
  Bus: "bus",
  Ferry: "ferry",
  Ride: "taxi",
  Walk: "walk",
  Drive: "car",
  "Way back": "stay",
  "Wake up": "wake",
  Sleep: "sleep",
  "Get ready": "ready",
  Pack: "suitcase",
  Breakfast: "breakfast",
  Café: "coffee",
  Drinks: "drinks",
  Snow: "snow",
  Spa: "spa",
  Museum: "museum",
  Show: "show",
  Shopping: "shopping",
  Tour: "tour",
  Outdoors: "outdoors",
  Water: "water",
};

const BY_MODE: Record<TravelMode, PlanSubject> = {
  drive: "car",
  ride: "taxi",
  shuttle: "shuttle",
  bus: "bus",
  train: "train",
  plane: "plane",
  ferry: "ferry",
  walk: "walk",
};

/** Closer readings, tried only from the subject on the left. */
const CLOSER: Partial<Record<PlanSubject, [RegExp, PlanSubject][]>> = {
  travel: [[says("gondola|cable car|chairlift|funicular"), "gondola"]],
  stay: [
    [says("cabin|chalet|lodge|hut"), "cabin"],
    [says("camping|campsite|campground|tent|rv"), "camping"],
    [
      says("house|home|apartment|condo|airbnb|vrbo|rental|cottage|villa"),
      "house",
    ],
    [says("hotel|inn|motel|resort|hostel|suite"), "hotel"],
  ],
  snow: [
    [says("snowboard|snowboarding"), "snowboard"],
    [says("skate|skating"), "skate"],
    [says("sled|sledding|sleigh|tubing|toboggan"), "sled"],
    [says("ski|skiing|slope|lift|lift ticket"), "ski"],
  ],
  outdoors: [[says("hike|hiking|trail|walk"), "hike"]],
  water: [
    [says("beach|beaches|shore|coast"), "beach"],
    [says("swim|swimming|pool"), "swim"],
  ],
  outing: [
    [says("gondola|cable car|chairlift|funicular"), "gondola"],
    [says("bonfire|campfire|fire ?pit|s'more"), "fire"],
  ],
  meal: [
    [says("cocoa|hot chocolate"), "coffee"],
    [says("dinner|supper"), "dinner"],
    [says("lunch|lunches"), "lunch"],
  ],
};

/** The meal a clock time suggests, for a restaurant typed by name alone. */
function mealAt(time: string): PlanSubject {
  if (time < "10:30") return "breakfast";
  if (time < "16:00") return "lunch";
  return time < "17:00" ? "meal" : "dinner";
}

type PicturedPlan = Pick<Activity, "title" | "category"> &
  Partial<Pick<Activity, "location" | "start_time" | "travel_mode">>;

/** What a plan's picture should show, closest first. Never empty. */
export function planPictures(plan: PicturedPlan): PlanSubject[] {
  const broad = BY_KIND[planKind(plan).label] ?? BY_CATEGORY[plan.category];
  // A stay is often typed "Check in", with the hotel's name as its place.
  const text =
    broad === "stay" ? `${plan.title} ${plan.location ?? ""}` : plan.title;
  const closer = CLOSER[broad]?.find(([words]) => words.test(text))?.[1];
  if (closer) return widening(closer);
  if (broad === "travel" && plan.travel_mode) {
    return widening(BY_MODE[plan.travel_mode]);
  }
  if (broad === "meal" && plan.start_time) {
    return widening(mealAt(plan.start_time));
  }
  return widening(broad);
}

/**
 * What a packed thing's picture should show, closest first: the kind the
 * packing list files it under ("teeth"), then its category ("toiletries").
 * A category picked by hand wins over the one its name suggests. Clothes
 * have their own drawings; see `outfits/garment-picture`.
 */
export function itemPictures(
  name: string,
  category?: PackingCategory,
): string[] {
  const filed = fileItem(name);
  const under = category ?? filed.category;
  const kind = filed.category === under ? filed.kind : null;
  return kind && kind !== under ? [kind, under] : [under];
}

/** The first subject on the list that the set has a picture of, or null. */
export function pickPicture<Picture>(
  subjects: readonly string[],
  set: Readonly<Record<string, Picture | undefined>>,
): Picture | null {
  for (const subject of subjects) {
    const picture = Object.hasOwn(set, subject) ? set[subject] : undefined;
    if (picture !== undefined) return picture;
  }
  return null;
}
