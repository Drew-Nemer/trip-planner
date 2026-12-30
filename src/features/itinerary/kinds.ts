import {
  AlarmClock,
  Bath,
  Bus,
  Car,
  CarTaxiFront,
  Coffee,
  Croissant,
  Drama,
  Footprints,
  House,
  Landmark,
  type LucideIcon,
  Luggage,
  Map as MapIcon,
  Moon,
  MountainSnow,
  Plane,
  Ship,
  ShoppingBag,
  Sparkles,
  TrainFront,
  Trees,
  Waves,
  Wine,
} from "lucide-react";
import type { Activity, ActivityCategory } from "@/lib/database.types";
import { ACTIVITY_CATEGORIES } from "./categories";

/**
 * Whether a plan is something to dress for. "wanted": it is, and a plan
 * without an outfit can be counted as missing one. "optional": an outfit can
 * be added, but none is ever missed (a train ride, an afternoon in). "never":
 * checking in, waking up, getting ready, sleeping and packing are not dressed
 * for.
 */
export type OutfitRule = "never" | "optional" | "wanted";

export type PlanKind = {
  /** One or two words for the kind: "Train", "Get ready", "Dinner". */
  label: string;
  icon: LucideIcon;
  /** Background and text colour classes for the icon. */
  tint: string;
  outfit: OutfitRule;
  /**
   * A kind that is a point in the day unless it was given a length: getting
   * up, lights out, getting ready, packing, checking in or out. Drawn as one
   * line at its time, never as a made-up hour. Ask `isMoment` about one
   * plan, since an end time makes it a stretch.
   */
  moment: boolean;
};

type Finer = {
  /** The categories this reading applies within. */
  within: ActivityCategory[];
  words: RegExp;
  label: string;
  icon: LucideIcon;
  outfit?: OutfitRule;
  moment?: true;
};

const BY_CATEGORY: Record<ActivityCategory, OutfitRule> = {
  travel: "optional",
  lodging: "never",
  downtime: "optional",
  other: "optional",
  food: "wanted",
  activity: "wanted",
  photo: "wanted",
};

const word = (words: string) => new RegExp(`(^|[^a-z])(${words})`, "i");

// Checked in order, within the plan's category only, so "Coffee" the food
// plan gets a cup and "Train to the coffee festival" stays a train. The
// category decides the colour; these decide the icon, the word and whether
// the plan is dressed for. Nobody has to pick from this list.
const FINER: Finer[] = [
  {
    within: ["travel"],
    words: word("flight|fly|flying|plane|land|takeoff|boarding"),
    label: "Flight",
    icon: Plane,
  },
  {
    within: ["travel"],
    words: word("train|amtrak|rail|subway|metro|tram"),
    label: "Train",
    icon: TrainFront,
  },
  {
    within: ["travel"],
    words: word("shuttle"),
    label: "Shuttle",
    icon: Bus,
  },
  {
    within: ["travel"],
    words: word("bus|coach|greyhound"),
    label: "Bus",
    icon: Bus,
  },
  { within: ["travel"], words: word("ferry|boat"), label: "Ferry", icon: Ship },
  {
    within: ["travel"],
    words: word("uber|lyft|taxi|cab"),
    label: "Ride",
    icon: CarTaxiFront,
  },
  {
    within: ["travel"],
    words: word("walk|on foot"),
    label: "Walk",
    icon: Footprints,
  },
  {
    within: ["travel"],
    words: word("drive|driving|car|road trip|gas"),
    label: "Drive",
    icon: Car,
  },
  {
    // After the ways of getting there: "Taxi to the airport" is a ride.
    within: ["travel"],
    words: word("airport"),
    label: "Flight",
    icon: Plane,
  },
  {
    // The trip back to where they are staying. A named way of getting
    // there ("Shuttle back to the lodge") has already matched above.
    within: ["travel", "downtime", "other"],
    words: word("back to|return to|head(ing)? back|go(ing)? back|back home"),
    label: "Way back",
    icon: House,
  },
  {
    within: ["downtime", "other", "activity"],
    words: word("wake|alarm|get up|rise and shine"),
    label: "Wake up",
    icon: AlarmClock,
    outfit: "never",
    moment: true,
  },
  {
    within: ["downtime", "other", "activity"],
    words: word("sleep|bed ?time|lights out|nap|go to bed|turn in"),
    label: "Sleep",
    icon: Moon,
    outfit: "never",
    moment: true,
  },
  {
    within: ["downtime", "other", "activity"],
    words: word(
      "get(ting)? ready|shower|hair|make ?up|get(ting)? dressed|change (clothes|outfits?)|freshen up",
    ),
    label: "Get ready",
    icon: Sparkles,
    outfit: "never",
    moment: true,
  },
  {
    within: ["downtime", "other", "activity"],
    words: word("(un|re)?pack"),
    label: "Pack",
    icon: Luggage,
    outfit: "never",
    moment: true,
  },
  {
    within: ["food"],
    words: word("breakfast|brunch|bakery|pastr"),
    label: "Breakfast",
    icon: Croissant,
  },
  {
    within: ["food"],
    words: word("coffee|cafe|café|tea"),
    label: "Café",
    icon: Coffee,
  },
  {
    within: ["food"],
    words: word("drinks?|bar|cocktail|wine|brewery|nightcap|aperitif|pub"),
    label: "Drinks",
    icon: Wine,
  },
  {
    within: ["activity"],
    words: word("ski|snowboard|snowmobil|sled|skat|snowshoe|tubing|lift"),
    label: "Snow",
    icon: MountainSnow,
  },
  {
    within: ["activity"],
    words: word("spa|massage|sauna|hot tub|facial|nails|salon"),
    label: "Spa",
    icon: Bath,
  },
  {
    within: ["activity"],
    words: word("museum|gallery|exhibit"),
    label: "Museum",
    icon: Landmark,
  },
  {
    within: ["activity"],
    words: word(
      "show|concert|live music|theat|opera|ballet|movie|cinema|comedy",
    ),
    label: "Show",
    icon: Drama,
  },
  {
    within: ["activity"],
    words: word("shop|market|boutique|outlet|mall"),
    label: "Shopping",
    icon: ShoppingBag,
  },
  {
    within: ["activity"],
    words: word("tour|sightsee"),
    label: "Tour",
    icon: MapIcon,
  },
  {
    within: ["activity"],
    words: word("hike|hiking|horse|trail|walk|park|garden|falls|ranch|farm"),
    label: "Outdoors",
    icon: Trees,
  },
  {
    within: ["activity"],
    words: word("swim|beach|pool|lake|kayak|paddle|surf"),
    label: "Water",
    icon: Waves,
  },
];

/**
 * What kind of plan this is, read from its category and its name. The
 * category sets the colour; the name refines the icon and the word, and says
 * whether it is something to dress for.
 */
export function planKind(
  activity: Pick<Activity, "title" | "category">,
): PlanKind {
  const family = ACTIVITY_CATEGORIES[activity.category];
  const finer = FINER.find(
    (kind) =>
      kind.within.includes(activity.category) &&
      kind.words.test(activity.title),
  );
  return {
    label: finer?.label ?? family.label,
    icon: finer?.icon ?? family.icon,
    tint: family.tint,
    outfit: finer?.outfit ?? BY_CATEGORY[activity.category],
    // A stay's two times are a check-in and a check-out, days apart.
    moment: finer?.moment ?? activity.category === "lodging",
  };
}

/**
 * True for a plan to draw as a single line at its time: getting up, lights
 * out, getting ready, packing, a check-in or a check-out. The same rule as
 * the calendar's. Anything of those kinds that was given an end time
 * ("Get ready 6 to 7") lasts, and is a stretch like any other. A stay's end
 * time is its check-out, so a stay is always two moments.
 */
export function isMoment(
  activity: Pick<Activity, "title" | "category" | "end_time">,
): boolean {
  if (!planKind(activity).moment) return false;
  return activity.category === "lodging" || !activity.end_time;
}

/** True for a plan that can be counted as missing an outfit. */
export function wantsOutfit(
  activity: Pick<Activity, "title" | "category">,
): boolean {
  return planKind(activity).outfit === "wanted";
}

/**
 * True for time spent wherever the travellers already are: waking up,
 * getting ready, sleeping, packing. It is not a place, so no journey starts
 * "from Wake up".
 */
export function isTimeIn(
  activity: Pick<Activity, "title" | "category">,
): boolean {
  return (
    activity.category !== "lodging" && planKind(activity).outfit === "never"
  );
}

/** "Ice skating?" for a maybe, also when she typed the question mark herself. */
export const asMaybe = (name: string) => `${name.replace(/[\s?]+$/, "")}?`;

/** True for "Get ready for dinner", "Shower", "Hair and make-up". */
export function isGettingReady(
  activity: Pick<Activity, "title" | "category">,
): boolean {
  return planKind(activity).label === "Get ready";
}

const RETURN = /^(?:back|return(?:ing)?|head(?:ing)? back|go(?:ing)? back)\b/i;

/**
 * True for the trip back to where the travellers are staying: "Back to the
 * lodge". It starts wherever the day's last plan was, never from the stay.
 */
export function isReturn(
  activity: Pick<Activity, "title" | "category"> &
    Partial<Pick<Activity, "goes_to">>,
): boolean {
  // "Taxi home" is one too, once it says that home is where it goes.
  if (activity.goes_to && activity.category === "travel") return true;
  return activity.category !== "lodging" && RETURN.test(activity.title.trim());
}

/**
 * True for a way back that is only that: it goes to where they are staying,
 * or home, with nothing booked for it. It is a line in the day, not a plan
 * to look at.
 */
export function isWayBack(
  activity: Pick<Activity, "category" | "goes_to" | "status">,
): boolean {
  return (
    activity.category === "travel" &&
    activity.goes_to !== null &&
    activity.status !== "booked" &&
    activity.status !== "idea"
  );
}

/** Where a trip back ends: "Back to the Fieldstone Lodge" is "Fieldstone Lodge". */
export function returnsTo(title: string): string {
  return title.replace(/^.*?\bto\s+(?:the\s+|our\s+)?/i, "") || title;
}
