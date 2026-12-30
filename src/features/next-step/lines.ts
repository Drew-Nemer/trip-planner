import { planKind } from "@/features/itinerary/kinds";
import { whatFor } from "@/features/reminders/wording";
import type { Activity, Trip } from "@/lib/database.types";
import { routes } from "@/lib/routes";

/** The line at the top of a trip that leads from its plans into packing. */
export type PackLine = {
  title: string;
  /** What it is for, in the names of their own plans. */
  line: string;
  href: string;
};

/** This many things to dress for, and there is something to pack for. */
const ENOUGH = 3;
/** Longer than this, a name says too much for the middle of a line. */
const SHORT_NAME = 22;

const listing = new Intl.ListFormat("en", { type: "conjunction" });

/** "Horse riding" and "Sleigh ride" are things to do, "Harrison’s" is a name. */
const THING_TO_DO =
  /^[A-Z][a-z]+(?: [a-z]+)*(?<=ing|rides?|lessons?|walk|hike|class|massage)$/;
const midSentence = (name: string) =>
  THING_TO_DO.test(name) ? name[0].toLowerCase() + name.slice(1) : name;

/** "skiing", "horse riding" and "dinner": two things to do and one to eat. */
function namesOf(plans: Activity[]): string[] {
  const named = plans.flatMap((plan) => {
    const words = whatFor(plan);
    // "To see the falls" does not follow "bring for".
    if (!words.startsWith("for ")) return [];
    const name = words
      .replace(/^for (?:the )?/, "")
      .split(/ (?:at|in|with) /)[0];
    return name.length <= SHORT_NAME ? [{ name: midSentence(name), plan }] : [];
  });
  const names = (isFood: boolean) => [
    ...new Set(
      named
        .filter(({ plan }) => (plan.category === "food") === isFood)
        .map(({ name }) => name),
    ),
  ];
  // Nobody packs for lunch when there is a dinner to dress for.
  const meals = names(true);
  const meal = meals.find((name) => /^dinner|^drinks/i.test(name)) ?? meals[0];
  return [...names(false).slice(0, 2), ...(meal ? [meal] : [])];
}

/**
 * Null while there is little to pack for, once the packing list has more than
 * the clothes of their looks, and from the day they leave: then Packing is
 * where it is needed, or too late to ask.
 */
export function packLine({
  spaceKey,
  trip,
  plans,
  today,
  listed,
}: {
  spaceKey: string;
  trip: Pick<Trip, "id" | "start_date">;
  plans: Activity[];
  /** Null when nobody knows what day it is for them. */
  today: string | null;
  /** How many things are on the packing list that no look wears. */
  listed: number;
}): PackLine | null {
  if (!today || today >= trip.start_date || listed > 0) return null;
  const toDressFor = plans.filter(
    (plan) =>
      plan.status !== "skipped" &&
      plan.status !== "done" &&
      !plan.on_shelf &&
      planKind(plan).outfit === "wanted",
  );
  if (toDressFor.length < ENOUGH) return null;
  const names = namesOf(toDressFor);
  return {
    title: "Ready to pack?",
    line: `See what to bring for ${names.length > 0 ? listing.format(names) : "your plans"}.`,
    href: `${routes.packing(spaceKey, trip.id)}?start=ideas`,
  };
}
