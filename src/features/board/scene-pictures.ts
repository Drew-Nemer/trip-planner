import { SCENES } from "@/components/kit/day";
import { planKind } from "@/features/itinerary/kinds";
import type { Activity } from "@/lib/database.types";

type SceneName = keyof typeof SCENES;

// A name can say more than its kind does: every lift ride is "Snow".
const BY_WORD: [RegExp, SceneName][] = [
  [/\b(gondola|chair ?lift|tram|cable car|funicular)\b/i, "gondola"],
  [/\b(cocoa|hot chocolate)\b/i, "cocoa"],
  [/\b(bon ?fire|camp ?fire|fire ?pit|fireplace|s['’]?mores)\b/i, "fire"],
  [/\b(photos?|pictures|photo ?shoot|selfies?)\b/i, "photo"],
  [/\b(dinner|supper)\b/i, "dinner"],
  [/\b(lunch|pizza|tacos?|soup|picnic|snacks?)\b/i, "lunch"],
];

/** Every word `planKind` can give, and the picture that shows it. */
const BY_KIND: Record<string, SceneName> = {
  Flight: "flight",
  Train: "train",
  Shuttle: "bus",
  Bus: "bus",
  Ferry: "boat",
  Ride: "taxi",
  Walk: "walk",
  Drive: "drive",
  "Way back": "inn",
  "Wake up": "bed",
  Sleep: "bed",
  "Get ready": "ready",
  Pack: "pack",
  Breakfast: "breakfast",
  Café: "cafe",
  Drinks: "drinks",
  Snow: "ski",
  Spa: "spa",
  Museum: "museum",
  Show: "show",
  Shopping: "shopping",
  Tour: "walk",
  Outdoors: "outdoors",
  Water: "beach",
};

const BY_CATEGORY: Partial<Record<Activity["category"], SceneName>> = {
  travel: "drive",
  lodging: "inn",
  food: "dinner",
  activity: "walk",
  photo: "photo",
  downtime: "rest",
};

/**
 * The drawn picture for a plan's card, from its name and its category. Left
 * out for a plan that says nothing about what it is: its icon stands in.
 */
export function sceneOf(
  plan: Pick<Activity, "title" | "category">,
): string | undefined {
  const kind = BY_KIND[planKind(plan).label];
  // A stay or a journey keeps its own picture: "Shuttle to the gondola" is a bus.
  const word =
    plan.category === "lodging" || (plan.category === "travel" && kind)
      ? undefined
      : BY_WORD.find(([words]) => words.test(plan.title))?.[1];
  const name = word ?? kind ?? BY_CATEGORY[plan.category];
  return name && SCENES[name];
}

/** For the morning a stay ends. */
export const CHECK_OUT = SCENES.key;
