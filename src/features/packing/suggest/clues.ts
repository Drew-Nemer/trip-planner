import type { Scene } from "@/features/pictures/scenery";
import type { PlanSubject } from "@/features/pictures/subjects";
import {
  type Doing,
  goesBy,
  type PlanFact,
  planDoing,
  planOf,
  type TripFacts,
} from "./facts";

/** What a reason comes from. Things are offered in this order. */
export const GROUPS = [
  "weather",
  "plans",
  "goes-with",
  "journey",
  "everyday",
  "usual",
] as const;
export type Group = (typeof GROUPS)[number];

/** One reason to bring a thing: "Down to 12°", from the weather. */
export type Clue = { why: string; group: Group };

/** Degrees in Fahrenheit. */
const FREEZING = 33;
const CHILLY = 48;
const COOL_NIGHT = 62;
const WARM_DAY = 68;
const HOT_DAY = 80;

const WAYS = {
  plane: "For the flight",
  train: "For the train",
  bus: "For the bus",
  ferry: "For the ferry",
} as const satisfies Partial<Record<PlanSubject, string>>;

const SCENES: Partial<Record<Scene, string>> = {
  beach: "For the beach",
  desert: "For the desert",
  lake: "For the lake",
  forest: "For the woods",
  city: "For walking around",
  "old-town": "For walking around",
  "harbor-city": "For walking around",
  brownstones: "For walking around",
  downtown: "For walking around",
};

/** The most letters of a name that a reason has room for. */
const LONG = 24;

const lowerFirst = (text: string) => text[0].toLowerCase() + text.slice(1);
const says = (words: string[]) =>
  new RegExp(`\\b(?:${words.join("|")})s?\\b`, "i");

const clue = (group: Group, why: string | null | undefined): Clue | null =>
  why ? { why, group } : null;
const forPlan = (plan: PlanFact | null) =>
  clue("plans", plan && `For ${plan.title}`);

/**
 * The questions the list of things asks about a trip. Each answers with a
 * reason that can be shown, or null.
 */
export type Clues = ReturnType<typeof cluesFor>;

export function cluesFor(
  facts: TripFacts,
  /** What this person has on the list, their hair plans, and their bags. */
  own: { names: string[]; styling: string[]; carryOnOnly: boolean },
) {
  const { sky, plans, scene } = facts;
  const cold = (from: number, to: number) =>
    sky !== null && sky.low > from && sky.low <= to;
  const warm = (from: number) => sky !== null && sky.high >= from;

  // With no weather to go by, plans that speak of snow still say enough.
  const snow = clue(
    "weather",
    sky ? sky.snow : scene.startsWith("snowy") ? "For the snow" : null,
  );
  const freezing = cold(Number.NEGATIVE_INFINITY, FREEZING)
    ? clue("weather", sky?.coldest)
    : snow;
  const chilly =
    !freezing && cold(FREEZING, CHILLY) ? clue("weather", sky?.coldest) : null;
  return {
    snow,
    freezing,
    chilly,
    rain: clue("weather", sky?.rain),
    /** Warm enough by day to forget a layer for the evening. */
    coolNights:
      !freezing && cold(CHILLY, COOL_NIGHT) && warm(WARM_DAY)
        ? clue("weather", sky?.coldest)
        : null,
    sunny: warm(WARM_DAY) ? clue("weather", sky?.warmest) : null,
    hot: warm(HOT_DAY) ? clue("weather", sky?.warmest) : null,

    /** Is the trip somewhere like this? */
    scene: (...scenes: Scene[]) =>
      scenes.includes(scene) ? clue("plans", SCENES[scene]) : null,
    /** Is there a plan of this kind? */
    plan: (...subjects: PlanSubject[]) => forPlan(planOf(plans, subjects)),
    /** Is there a plan to do something like this? */
    doing: (...doing: Doing[]) => forPlan(planDoing(plans, ...doing)),

    /** Is any of the way there, or back, by one of these? */
    way: (...ways: (keyof typeof WAYS)[]) => {
      const way = ways.find((one) => goesBy(plans, one));
      return clue("journey", way && WAYS[way]);
    },
    carryOnOnly: clue(
      "journey",
      own.carryOnOnly ? "Carry-on: up to 3.4 oz" : null,
    ),
    driving: clue(
      "journey",
      goesBy(plans, "car") || plans.some((one) => one.travel_mode === "drive")
        ? "For the drive"
        : null,
    ),
    abroad: clue(
      "journey",
      facts.abroad[0] && `${facts.abroad[0].town} is abroad`,
    ),
    otherPlugs: clue(
      "journey",
      facts.abroad.some((stop) => stop.otherPlugs) ? "Other sockets" : null,
    ),

    /** Is there something on the list that this goes with? */
    with: (...words: string[]) => {
      const name = own.names.find((one) => says(words).test(one));
      if (!name) return null;
      // "The black heels" says which. A whole sentence of a name doesn't fit.
      const which =
        name.length > LONG ? (name.match(says(words))?.[0] ?? name) : name;
      return clue("goes-with", `For the ${lowerFirst(which)}`);
    },
    /** Does a look say its hair or makeup is done like this? */
    styled: (...words: string[]) => {
      const part = own.styling
        .flatMap((text) => text.split(/[,;:.\n]+/))
        .map((text) => text.trim())
        .find((text) => says(words).test(text));
      return clue("goes-with", part && `For ${lowerFirst(part)}`);
    },
  };
}
