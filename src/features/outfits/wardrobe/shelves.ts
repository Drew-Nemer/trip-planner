import { byTime } from "@/features/itinerary/days";
import { planKind, wantsOutfit } from "@/features/itinerary/kinds";
import { guessActivityCategory } from "@/features/itinerary/quick-add";
import { planPictures } from "@/features/pictures/subjects";
import type { Activity, Person } from "@/lib/database.types";
import { isOnlyStarted, undressedPlans } from "../looks";
import { placeInDay } from "../place";
import type { OutfitView } from "../queries";

/** One thing standing on a shelf: a look, or a plan with nothing chosen. */
export type Stand = {
  /** What its name plate says. */
  name: string;
  /** Where it comes in its day: see `place.ts`. */
  place: number;
  /** The plan it is worn for that day, if any. */
  plan: Activity | null;
  /** Null for a plan with nothing chosen yet. */
  outfit: OutfitView | null;
};

export type Shelf = {
  /** Null for looks that have no day yet. */
  day: string | null;
  stands: Stand[];
  /** The plan the day is about, for the object at its side. */
  main: Activity | null;
};

const isOn = (plan: Activity) => plan.status !== "skipped";

/**
 * What a day is about: the thing to do, over the meals and the driving around
 * it. A day without one goes by its first plan that says anything.
 */
export function mainPlan(plans: Activity[]): Activity | null {
  const sorted = plans.filter(isOn).sort(byTime);
  const dressed = sorted.filter(wantsOutfit);
  return (
    dressed.find((plan) => plan.category === "activity") ??
    dressed[0] ??
    sorted.find((plan) => planKind(plan).outfit !== "never") ??
    sorted[0] ??
    null
  );
}

/**
 * What a look is for on one of its days, the first when none is named: the
 * plan its own name speaks of ("Pub dinner"), or else what the day is about.
 * So a look for the skiing is not for the breakfast before it. A look without
 * a name is called after its first plan, so it is for that one.
 */
export function lookFor(
  { plans, own_name: name }: Pick<OutfitView, "plans" | "own_name">,
  day: string | undefined = plans[0]?.day,
): Activity | null {
  const those = plans.filter((plan) => plan.day === day);
  if (!name) return those.filter(isOn).sort(byTime)[0] ?? null;
  const said = planPictures({
    title: name,
    category: guessActivityCategory(name),
  });
  for (const subject of said) {
    const spoken = those.find((plan) => planPictures(plan).includes(subject));
    if (spoken) return spoken;
  }
  return mainPlan(those);
}

/**
 * One person's wardrobe: a shelf for each day of the trip with the looks worn
 * then, in the order of the day. A look worn on two days stands on both. The
 * looks that belong to nobody in particular dress everyone, so they are in
 * each person's wardrobe.
 */
export function shelvesFor({
  days,
  outfits,
  activities,
  person,
  people,
  dressing = null,
}: {
  days: string[];
  outfits: OutfitView[];
  activities: Activity[];
  /** Whose: null when the household has not added any people. */
  person: Person | null;
  people: Person[];
  /** The look on the stage, which hangs here even with nothing on yet. */
  dressing?: string | null;
}): Shelf[] {
  const known = new Set(people.map(({ id }) => id));
  const mine = outfits.filter(
    (outfit) =>
      (person === null ||
        outfit.person_id === null ||
        outfit.person_id === person.id ||
        !known.has(outfit.person_id)) &&
      (outfit.id === dressing || !isOnlyStarted(outfit)),
  );

  const stands = new Map<string | null, Stand[]>(days.map((day) => [day, []]));
  const put = (day: string | null, stand: Stand) =>
    stands.set(day, [...(stands.get(day) ?? []), stand]);

  for (const outfit of mine) {
    const plans = outfit.plans.filter(isOn);
    const wornOn = [...new Set(plans.map((plan) => plan.day))];
    for (const day of wornOn) {
      const plan = plans.filter((one) => one.day === day).sort(byTime)[0];
      const name = outfit.own_name ?? plan.title;
      put(day, { name, place: placeInDay(outfit, plan), plan, outfit });
    }
    if (wornOn.length === 0) {
      const place = placeInDay(outfit);
      // Its shelf already says the day, which is all it could be called by.
      const name =
        outfit.own_name ?? (outfit.pieces.length ? outfit.name : "New outfit");
      put(outfit.day, { name, place, plan: null, outfit });
    }
  }
  for (const plan of undressedPlans(activities, outfits, person, people)) {
    const place = placeInDay({ day_place: null, time_of_day: null }, plan);
    put(plan.day, { name: plan.title, place, plan, outfit: null });
  }

  return [...stands]
    .sort(([a], [b]) => (a ?? "9999").localeCompare(b ?? "9999"))
    .map(([day, standing]) => ({
      day,
      stands: standing.sort((a, b) => a.place - b.place),
      main: mainPlan(activities.filter((plan) => plan.day === day)),
    }));
}

/**
 * What the wardrobe holds, each look once: "5 outfits, 1 to choose", or
 * "6 outfits to choose" while there is none. A look that was started and has
 * nothing on yet is still to choose. Next to a day there is only room for the
 * half that matters.
 */
export function countLooks(shelves: Shelf[], short = false): string {
  const standing = shelves.flatMap(({ stands }) => stands);
  const worn = [
    ...new Set(standing.flatMap(({ outfit }) => (outfit ? [outfit] : []))),
  ];
  const looks = worn.filter(({ pieces }) => pieces.length > 0).length;
  const bare = worn.length - looks;
  const missing = bare + standing.filter(({ outfit }) => !outfit).length;
  const toChoose = missing > 0 && `${missing} to choose`;
  const count = (some: number) =>
    `${some} ${some === 1 ? "outfit" : "outfits"}`;
  if (short && toChoose) return toChoose;
  if (looks > 0) return [count(looks), toChoose].filter(Boolean).join(", ");
  // One phrase: beside the faces a phone has no room for both halves.
  return toChoose ? `${count(missing)} to choose` : "No outfits yet";
}

/**
 * The look to put on the stage: the next one she wears, or the first of the
 * trip before it starts and after it is over. One with something on comes
 * before one that was only started.
 */
export function nextLook(
  shelves: Shelf[],
  now: { today: string; minutes: number } | null,
): OutfitView | null {
  const looks = shelves.flatMap(({ day, stands }) =>
    stands.flatMap(({ outfit, place }) =>
      outfit ? [{ outfit, day, place }] : [],
    ),
  );
  const dressed = looks.filter(({ outfit }) => outfit.pieces.length > 0);
  const from = dressed.length > 0 ? dressed : looks;
  const next =
    now &&
    from.find(
      ({ day, place }) =>
        day !== null &&
        (day > now.today || (day === now.today && place >= now.minutes)),
    );
  return (next || from[0])?.outfit ?? null;
}
