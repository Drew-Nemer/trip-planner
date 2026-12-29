import { planKind } from "@/features/itinerary/kinds";
import { fileItem } from "@/features/packing/words";
import type {
  Activity,
  PackingCategory,
  TravelMode,
} from "@/lib/database.types";
import { plain } from "./city-kinds";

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
  bike: "travel",
  walk: "travel",
  gondola: "travel",

  stay: null,
  hotel: "stay",
  inn: "hotel",
  house: "stay",
  cabin: "house",
  camping: "stay",

  meal: null,
  breakfast: "meal",
  coffee: "meal",
  patisserie: "coffee",
  lunch: "meal",
  dinner: "meal",
  restaurant: "meal",
  drinks: "meal",
  cocktails: "drinks",

  outing: null,
  snow: "outing",
  ski: "snow",
  snowboard: "snow",
  skate: "snow",
  sled: "snow",
  spa: "outing",
  museum: "outing",
  show: "outing",
  dance: "outing",
  nightclub: "dance",
  shopping: "outing",
  tour: "outing",
  outdoors: "outing",
  park: "outdoors",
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
      says(
        "hotel|motel|holiday inn|marriott|hilton|hyatt|sheraton|westin|ritz|four seasons|fairmont|wyndham|radisson",
      ),
      "hotel",
    ],
    [says("inn|b&b|bed and breakfast|guest ?house"), "inn"],
    [
      says("house|home|apartment|condo|airbnb|vrbo|rental|cottage|villa"),
      "house",
    ],
    [says("resort|hostel|suite"), "hotel"],
  ],
  snow: [
    [says("snowboard|snowboarding"), "snowboard"],
    [says("skate|skating|rink"), "skate"],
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

/** Words that look like a place and are not one. */
const NOT_A_PLACE = new RegExp(
  [
    "party of \\w+",
    "bar harbor",
    "ba[rt] mitzvah",
    "parking",
    "park (the|your|our|and ride|at|ave|avenue|st|street|place|row|city)",
    "club (sandwich|soda|car)",
    "(gas|service|charging) station",
    "station wagon",
  ]
    .map((words) => `\\b(?:${words})\\b`)
    .join("|"),
  "gi",
);

const OUT: Activity["category"][] = ["activity", "other", "downtime"];
const EATING: Activity["category"][] = ["food", ...OUT];
const GOING: Activity["category"][] = ["travel"];

/**
 * Places and ways of travelling said in the name itself, for the categories
 * on the left. A night club or a patisserie is often filed as an activity,
 * so a word counts in every category where it can only mean the place.
 *
 * The word that comes first in the name wins: "Drinks before dinner" is
 * drinks, "Taxi to the ferry" is a taxi. Where two start together ("Beach
 * club") the higher line wins.
 */
const NAMED: [Activity["category"][], RegExp, PlanSubject][] = [
  [GOING, says("gondola|cable car|chairlift|funicular"), "gondola"],
  [GOING, says("ferry|car ferry|water taxi|boat|sail|sailing|cruise"), "ferry"],
  [GOING, says("bike|e-?bike|bicycle|biking|cycle|cycling"), "bike"],
  [GOING, says("flight|fly|flying|plane|airport"), "plane"],
  [
    GOING,
    says("train|amtrak|acela|eurostar|subway|metro|tram|light rail|station"),
    "train",
  ],
  [GOING, says("shuttle"), "shuttle"],
  [GOING, says("bus|buses|coach|greyhound"), "bus"],
  [GOING, says("uber|lyft|taxi|cab"), "taxi"],
  [GOING, says("drive|driving|car|rental car|road trip"), "car"],
  [GOING, says("walk|walking|on foot|stroll"), "walk"],

  [EATING, says("breakfast|brunch"), "breakfast"],
  [EATING, says("lunch|lunches"), "lunch"],
  [EATING, says("dinner|supper"), "dinner"],
  [
    EATING,
    says(
      "patiss?er(ie|y)|boulangerie|bakery|bakeries|pastry|pastries|croissant|macaron|cupcake|dessert|donut|doughnut|gelato|ice cream",
    ),
    "patisserie",
  ],
  [
    EATING,
    says("cafe|coffee|espresso|tea ?(room|house)|cocoa|hot chocolate"),
    "coffee",
  ],
  [
    EATING,
    says(
      "restaurant|ristorante|bistro|brasserie|trattoria|osteria|pizzeria|taqueria|steakhouse|chophouse|eatery|diner|grille?|tavern|(sushi|oyster|raw|noodle|salad|snack|tapas) bar",
    ),
    "restaurant",
  ],
  [
    EATING,
    says(
      "wine|winery|wineries|vineyard|brewery|breweries|beer|beer garden|pub|drink",
    ),
    "drinks",
  ],

  // Clubs that are not for dancing come before the ones that are.
  [EATING, says("(comedy|jazz) club"), "show"],
  [EATING, says("beach club"), "beach"],
  [
    EATING,
    says("(golf|country|tennis|yacht|book|health|sports?|ski|kids) club"),
    "outing",
  ],
  [
    EATING,
    says("night[ -]?club|dance club|club|clubbing|discotheque"),
    "nightclub",
  ],
  [OUT, says("dance (class|recital|show|performance)"), "show"],
  [OUT, says("pool party|pool parties|water park"), "swim"],
  [
    EATING,
    says("dance|dancing|disco|rave|dj|after ?party|party|parties"),
    "dance",
  ],
  [
    EATING,
    says(
      "cocktail|speakeasy|speakeasies|martini|margarita|happy hour|nightcap|aperitif|aperitivo|(rooftop|hotel|tiki|piano) bar|bar",
    ),
    "cocktails",
  ],

  [
    OUT,
    says(
      "(art )?museum|(art )?galler(y|ie)|musee|museo|moma|louvre|guggenheim|art (walk|fair|show)|exhibit|exhibition",
    ),
    "museum",
  ],
  [OUT, says("beach|beaches|seaside|boardwalk"), "beach"],
  [OUT, says("bike|e-?bike|bicycle|biking|cycle|cycling"), "bike"],
  [OUT, says("ferry|boat|sailing|cruise|catamaran"), "ferry"],
  [OUT, says("(national|state) park"), "outdoors"],
  [OUT, says("(theme|amusement|skate|terrain) park"), "outing"],
  [
    OUT,
    says("park|picnic|playground|(public |botanic(al)? |rose )?garden"),
    "park",
  ],
];

/** The place or way of travelling the name says first, if it says one. */
function namedIn({
  title,
  category,
}: Pick<Activity, "title" | "category">): PlanSubject | null {
  const text = plain(title).replace(NOT_A_PLACE, (words) =>
    " ".repeat(words.length),
  );
  let first: { at: number; subject: PlanSubject } | null = null;
  for (const [within, words, subject] of NAMED) {
    if (!within.includes(category)) continue;
    const at = text.search(words);
    if (at >= 0 && (!first || at < first.at)) first = { at, subject };
  }
  return first?.subject ?? null;
}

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
  const kind = planKind(plan);
  const broad = BY_KIND[kind.label] ?? BY_CATEGORY[plan.category];
  // "Get ready for the club" and "Pack for the beach" are not at the place.
  const named = kind.moment ? null : namedIn(plan);
  if (named) return widening(named);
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
