import type { Activity } from "@/lib/database.types";

/**
 * Which scenery suits a trip, or one of its days, read from the plans, the
 * stops and the dates. Closest first, like `planPictures`: a set with no
 * snowy mountains shows its mountains, and every list ends in "countryside",
 * the one scene a set has to have. Nobody has to pick a theme.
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
  | "countryside";

type Land = "mountains" | "beach" | "city" | "lake" | "forest" | "desert";

const says = (words: string) => new RegExp(`\\b(?:${words})s?\\b`, "gi");

const SNOW =
  "ski|skiing|snowboard|snowboarding|snowshoe|snowshoeing|sledding|snow tubing|ice skating|snow";

// In order: of two that are mentioned equally often, the earlier wins.
const LANDS: [Land, RegExp][] = [
  [
    "mountains",
    says(
      `${SNOW}|mountain|mount|mt|peak|summit|slope|gondola|chalet|alps|alpine`,
    ),
  ],
  [
    "beach",
    says(
      "beach|beaches|surf|surfing|snorkel|snorkeling|island|seaside|ocean|boardwalk|coast|bay",
    ),
  ],
  ["lake", says("lake|kayak|kayaking|canoe|canoeing|paddleboard")],
  ["desert", says("desert|canyon|dune|mesa|joshua tree")],
  [
    "forest",
    says("forest|wood|hike|hiking|trail|cabin|campground|camping|waterfall"),
  ],
  [
    "city",
    says(
      "city|downtown|museum|gallery|galleries|theater|theatre|broadway|opera|subway|skyline|rooftop",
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
};

/** The scenes that suit, closest first. Always ends in "countryside". */
export function sceneryFor({ places, plans }: SceneryOf): Scene[] {
  const firm = plans.filter((plan) => plan.status !== "skipped");
  const texts = [
    ...places,
    ...places,
    ...firm.map((plan) => `${plan.title} ${plan.location ?? ""}`),
  ];

  let best: { land: Land; count: number } | null = null;
  for (const [land, words] of LANDS) {
    // One vote for each name, however often it repeats a word.
    const count = texts.filter((text) => text.search(words) >= 0).length;
    if (count > (best?.count ?? 0)) best = { land, count };
  }
  if (!best) return ["countryside"];

  // Snow is drawn only when the plans speak of it. A date in January says
  // nothing about the weather in Florida, or south of the equator.
  const snow = texts.some((text) => text.search(says(SNOW)) >= 0);
  const snowy = snow ? SNOWY[best.land] : undefined;
  return snowy ? [snowy, ...FALLBACK[best.land]] : FALLBACK[best.land];
}
