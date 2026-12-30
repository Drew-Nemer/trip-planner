import type { Scene } from "@/features/pictures/scenery";
import { type PlanSubject, planPictures } from "@/features/pictures/subjects";
import type { Forecast } from "@/features/weather/forecast";
import type { Usual } from "@/features/weather/usual";
import type { Activity, PackingItem } from "@/lib/database.types";
import { formatShortDay } from "@/lib/dates";

/**
 * What is known about a trip that says what to pack: where, when, the
 * weather, the plans, the way there. Gathered once by `read.ts`. Everything
 * after that is worked out from these plain values, with no network.
 */
export type TripFacts = {
  /** Its first day. */
  starts: string;
  /** Days away, counting the day of leaving and the day of coming home. */
  days: number;
  scene: Scene;
  sky: Sky | null;
  plans: PlanFact[];
  /** Stops outside the country, by the name of the town. */
  abroad: { town: string; otherPlugs: boolean }[];
  /** How someone means to do their hair and face, a line per look. */
  styling: { personId: string | null; text: string }[];
  /** What was packed for the trips before this one, the newest trip first. */
  earlier: Earlier[];
};

export type PlanFact = Pick<
  Activity,
  "title" | "category" | "location" | "travel_mode"
> & {
  /** The people who go, by id, or null for everyone. */
  goers: readonly string[] | null;
};

export type Earlier = Pick<PackingItem, "name" | "person_id"> & {
  /** Where that trip went: "Stowe". */
  town: string | null;
};

/** The weather of a whole trip. Each line is a reason, ready to be read. */
export type Sky = {
  /** In Fahrenheit whatever the place uses, to compare against. */
  low: number;
  high: number;
  /** "Down to 12°", in the place's own degrees. */
  coldest: string;
  /** "Up to 84°". */
  warmest: string;
  /** "Snow on Sat, Jan 2", or null for no snow. */
  snow: string | null;
  /** "Rain on Sat, Jun 12". */
  rain: string | null;
};

/** A chance of rain or snow worth packing for, in percent. */
const LIKELY = 40;
/** The share of days that makes a place rainy, or snowy, at that time. */
const OFTEN = 0.25;

const isSnow = (code: number) =>
  (code >= 71 && code <= 77) || code === 85 || code === 86;
const isRain = (code: number) =>
  (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;

const inFahrenheit = (degrees: number, already: boolean) =>
  already ? degrees : (degrees * 9) / 5 + 32;

const monthName = (day: string) =>
  new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );

/** The weather of one stop, from its forecast. */
export function skyFrom(
  forecast: Pick<Forecast, "days" | "fahrenheit">,
): Sky | null {
  // Without the unit, 20° could be a hot day or a freezing one.
  if (forecast.fahrenheit === undefined) return null;
  const unit = forecast.fahrenheit;
  const days = Object.entries(forecast.days).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  if (days.length === 0) return null;
  const low = Math.min(...days.map(([, day]) => day.low));
  const high = Math.max(...days.map(([, day]) => day.high));
  const first = (falls: (code: number) => boolean) =>
    days.find(([, day]) => falls(day.code) && (day.wet ?? 100) >= LIKELY)?.[0];
  const snow = first(isSnow);
  const rain = first(isRain);
  return {
    low: inFahrenheit(low, unit),
    high: inFahrenheit(high, unit),
    coldest: `Down to ${low}°`,
    warmest: `Up to ${high}°`,
    snow: snow ? `Snow on ${formatShortDay(snow)}` : null,
    rain: rain ? `Rain on ${formatShortDay(rain)}` : null,
  };
}

/** Some nights are colder than an average one, and some days warmer. */
const SWING = 5;

/** The weather of one stop too far ahead to forecast, from earlier years. */
export function skyFromUsual(usual: Usual, day: string): Sky {
  const month = monthName(day);
  return {
    low: inFahrenheit(usual.low, usual.fahrenheit) - SWING,
    high: inFahrenheit(usual.high, usual.fahrenheit) + SWING,
    coldest: `Nights near ${usual.low}° in ${month}`,
    warmest: `Days near ${usual.high}° in ${month}`,
    snow: usual.snowy >= OFTEN ? `Often snow in ${month}` : null,
    rain: usual.rainy >= OFTEN ? `Often rain in ${month}` : null,
  };
}

/** The weather of all the stops as one: the coldest and the warmest of them. */
export function joinSkies(skies: Sky[]): Sky | null {
  if (skies.length === 0) return null;
  const coldest = skies.reduce((a, b) => (b.low < a.low ? b : a));
  const warmest = skies.reduce((a, b) => (b.high > a.high ? b : a));
  return {
    low: coldest.low,
    high: warmest.high,
    coldest: coldest.coldest,
    warmest: warmest.warmest,
    snow: skies.find((sky) => sky.snow)?.snow ?? null,
    rain: skies.find((sky) => sky.rain)?.rain ?? null,
  };
}

const WHERE: Record<Scene, string> = {
  "snowy-mountains": "snowy mountains",
  "snowy-city": "a snowy city",
  "snowy-forest": "snowy woods",
  mountains: "the mountains",
  beach: "the beach",
  city: "the city",
  lake: "the lake",
  forest: "the woods",
  desert: "the desert",
  countryside: "",
  "old-town": "an old town",
  "harbor-city": "a harbor",
  brownstones: "the city",
  downtown: "the city",
};

/** What the suggestions are for, in a few words: "For a harbor in June". */
export function headingFor(
  facts: Pick<TripFacts, "scene" | "starts" | "days">,
) {
  const where =
    WHERE[facts.scene] || (facts.days === 1 ? "one day" : `${facts.days} days`);
  return `For ${where} in ${monthName(facts.starts)}`;
}

/** Things to do that call for something, told by words in a plan's name. */
const DOING = {
  winter:
    "snowshoe|snowshoeing|ice fishing|dog ?sled|dog ?sledding|snowmobile|snowmobiling",
  water:
    "swim|swimming|pool|hot tub|jacuzzi|sauna|spa|surf|surfing|snorkel|snorkeling|paddleboard|kayak|kayaking|canoe|canoeing|raft|rafting|water ?park|hot spring",
  boat: "boat|cruise|sail|sailing|whale watch|whale watching",
  riding: "horse|horseback|ranch|stable|trail ride|sleigh",
  dressy:
    "wedding|gala|cocktail|cocktails|fine dining|tasting menu|opera|ballet|theater|theatre|broadway|symphony|jazz|speakeasy|anniversary|new year'?s eve|nye|rehearsal dinner|(?:get|getting) (?:ready|dressed) for dinner|black tie|formal",
  dancing: "club|nightclub|dance|dancing|party",
  workout: "gym|workout|yoga|pilates|run|running|marathon|5k|barre|spin class",
  loud: "concert|festival|live music|show|stadium|game",
  working: "meeting|conference|interview|client|presentation|workshop|office",
  photos: "photo|photos|photo ?shoot|portrait",
  camping: "camping|campsite|campground|tent|campfire",
} as const;
export type Doing = keyof typeof DOING;

const DOING_WORDS = Object.fromEntries(
  Object.entries(DOING).map(([key, words]) => [
    key,
    new RegExp(`\\b(?:${words})s?\\b`, "i"),
  ]),
) as Record<Doing, RegExp>;

/** The first plan that shows one of these, or null. */
export function planOf(
  plans: PlanFact[],
  subjects: readonly PlanSubject[],
): PlanFact | null {
  return (
    plans.find((plan) =>
      planPictures(plan).some((subject) => subjects.includes(subject)),
    ) ?? null
  );
}

/** Whether some of the way goes like this, however short the ride. */
export function goesBy(plans: PlanFact[], way: PlanSubject): boolean {
  // Its closest picture: a taxi is a car too, but nobody drives it.
  return plans.some((plan) => planPictures(plan)[0] === way);
}

/** The first plan whose name says one of these is being done, or null. */
export function planDoing(
  plans: PlanFact[],
  ...doing: Doing[]
): PlanFact | null {
  return (
    plans.find(
      (plan) =>
        // A ride to the club is not dancing, and a hotel with a pool is.
        plan.category !== "travel" &&
        doing.some((one) => DOING_WORDS[one].test(plan.title)),
    ) ?? null
  );
}
