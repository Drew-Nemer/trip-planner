import type { Activity } from "@/lib/database.types";
import { type CityKind, cityKindFor, isCity, plain } from "./city-kinds";
import type { Snow } from "./season";

/**
 * Which scenery suits a trip, or one of its days, read from the plans, the
 * stops and the dates. Closest first, like `planPictures`: a set with no
 * snowy mountains shows its mountains, and every list ends in "countryside",
 * the one scene a set has to have. Nobody has to pick a theme.
 * A city trip gets the kind of city that comes closest, then the skyline.
 */
export type Scene =
  | "snowy-mountains"
  | "snowy-city"
  | "snowy-forest"
  | "mountains"
  | "beach"
  | "city"
  | "lake"
  | "forest"
  | "desert"
  | "countryside"
  | CityKind;

type Land = "mountains" | "beach" | "city" | "lake" | "forest" | "desert";

const says = (words: string) => new RegExp(`\\b(?:${words})s?\\b`, "gi");

const SNOW =
  "ski|skiing|snowboard|snowboarding|snowshoe|snowshoeing|sledding|snow tubing|ice skating|snow";

// Some are called a city, and some are reached through one.
const SKI_TOWNS =
  "stowe|killington|aspen|vail|breckenridge|telluride|park city|jackson hole|whistler|banff|zermatt|chamonix";

// In order: of two that are mentioned equally often, the earlier wins.
const LANDS: [Land, RegExp][] = [
  [
    "mountains",
    says(
      `${SNOW}|mountain|mount|mt|peak|summit|slope|gondola|chalet|alps|alpine|${SKI_TOWNS}`,
    ),
  ],
  [
    "beach",
    says(
      "beach|beaches|surf|surfing|snorkel|snorkeling|island|seaside|ocean|boardwalk|coast|bay",
    ),
  ],
  ["lake", says("(?<!salt )lake|kayak|kayaking|canoe|canoeing|paddleboard")],
  ["desert", says("desert|canyon|dune|mesa|joshua tree")],
  [
    "forest",
    says("forest|wood|hike|hiking|trail|cabin|campground|camping|waterfall"),
  ],
  [
    "city",
    says(
      "city|downtown|museum|gallery|galleries|theater|theatre|broadway|opera|subway|skyline|rooftop|old town|cathedral|castle|palace|harbor|harbour|waterfront|brownstone",
    ),
  ],
];

const FALLBACK: Record<Land, Scene[]> = {
  mountains: ["mountains", "countryside"],
  beach: ["beach", "countryside"],
  city: ["city", "countryside"],
  lake: ["lake", "forest", "countryside"],
  forest: ["forest", "countryside"],
  desert: ["desert", "countryside"],
};

const SNOWY: Partial<Record<Land, Scene>> = {
  mountains: "snowy-mountains",
  city: "snowy-city",
  forest: "snowy-forest",
  lake: "snowy-forest",
};

export type SceneryOf = {
  /** Names of the trip and its stops. Each counts as much as two plans. */
  places: readonly string[];
  plans: readonly Pick<Activity, "title" | "location" | "status">[];
  /** Whether there is snow then and there. Left out, the plans decide. */
  snow?: Snow;
};

const speaksOfSnow = (text: string) => text.search(says(SNOW)) >= 0;

/** The scenes that suit, closest first. Always ends in "countryside". */
export const sceneryFor = (of: SceneryOf): Scene[] => readScenery(of).scenes;

/** The same, with the places and plans that say so, as they are written. */
export function readScenery({ places, plans, snow = "could" }: SceneryOf): {
  scenes: Scene[];
  because: string[];
} {
  const firm = plans.filter((plan) => plan.status !== "skipped");
  const said = firm.map((plan) =>
    plain(`${plan.title} ${plan.location ?? ""}`),
  );
  const texts = [...places, ...places, ...said].map(plain);

  let best: { land: Land; words: RegExp; count: number } | null = null;
  for (const [land, words] of LANDS) {
    // One vote for each name, however often it repeats a word.
    let count = texts.filter((text) => text.search(words) >= 0).length;
    // The name of a known city counts once, not twice: it may only be where
    // the train leaves for the mountains.
    if (land === "city") count += places.filter(isCity).length;
    if (count > (best?.count ?? 0)) best = { land, words, count };
  }
  if (!best) {
    // "Vermont" in January, before anyone wrote down what they do there. A
    // plan by itself, such as a dinner, names no place and says nothing.
    const isWhite = snow === "lies" && places.length > 0;
    return {
      scenes: isWhite
        ? ["snowy-mountains", ...FALLBACK.mountains]
        : ["countryside"],
      because: [],
    };
  }
  const { land, words } = best;

  // Where it could lie, it is drawn when the plans speak of it.
  const isSnowy =
    snow === "lies" || (snow === "could" && texts.some(speaksOfSnow));
  const snowy = isSnowy ? SNOWY[land] : undefined;
  const kind = land === "city" ? cityKindFor(places, said) : null;
  const tells = (text: string) => plain(text).search(words) >= 0;
  const named = [
    ...places.filter(
      (place) => tells(place) || (land === "city" && isCity(place)),
    ),
    ...firm.map(({ title }) => title).filter(tells),
  ];
  // Only where nothing else says it: "Dinner" is no reason, its address is.
  const addresses = firm
    .flatMap(({ location }) => location ?? [])
    .filter(tells);
  return {
    scenes: [snowy, kind, ...FALLBACK[land]].filter((scene) => scene != null),
    because: named.length > 0 ? named : addresses,
  };
}

/**
 * A stop named after a city is that city, whatever is planned there: a paddle
 * on Lake Union does not take them out of Seattle. Only snow changes it.
 */
export function cityScenery(
  place: string,
  plans: SceneryOf["plans"],
  snow: Snow = "could",
): ReturnType<typeof readScenery> {
  const says =
    snow === "never"
      ? undefined
      : plans.find(
          ({ status, title, location }) =>
            status !== "skipped" &&
            speaksOfSnow(plain(`${title} ${location ?? ""}`)),
        );
  const kind = cityKindFor([place], []);
  return {
    scenes: [
      ...(says || snow === "lies" ? (["snowy-city"] as const) : []),
      ...(kind ? [kind] : []),
      ...FALLBACK.city,
    ],
    because: says ? [place, says.title] : [place],
  };
}
