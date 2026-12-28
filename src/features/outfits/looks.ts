import { wantsOutfit } from "@/features/itinerary/kinds";
import type { Activity, Outfit, Person } from "@/lib/database.types";
import { formatShortDay, formatTime } from "@/lib/dates";
import type { OutfitView } from "./queries";
import { TIME_OF_DAY_VALUES, whenLabel } from "./when";

/** What is left to pack for an outfit, in a word and a colour. */
export function packingState(outfit: Pick<OutfitView, "pieces">): {
  left: number;
  text: string;
  tone: string;
} {
  const left = outfit.pieces.filter((piece) => !piece.packed).length;
  if (outfit.pieces.length === 0) {
    return { left, text: "No pieces yet", tone: "text-muted-foreground" };
  }
  return left === 0
    ? { left, text: "Packed", tone: "text-success" }
    : { left, text: `${left} to pack`, tone: "text-hot" };
}

/**
 * Whether a look is held as it is: she closed the lock, or every piece of
 * every choice is packed. Nothing goes on or comes off until it is opened.
 */
export const isLocked = ({
  locked,
  pieces,
}: {
  locked: boolean;
  pieces: readonly { packed: boolean }[];
}): boolean =>
  locked || (pieces.length > 0 && pieces.every((piece) => piece.packed));

/**
 * Where an outfit falls in the trip, as text that sorts. The plans it is
 * worn for say it best; without any, the day and time of day it was given.
 * Outfits with neither come last.
 */
function wornAt(outfit: OutfitView): string {
  const first = outfit.plans[0];
  if (first) return `${first.day} ${first.start_time ?? "99"}`;
  const time = outfit.time_of_day
    ? TIME_OF_DAY_VALUES.indexOf(outfit.time_of_day)
    : 9;
  return `${outfit.day ?? "9999"} 99${time}`;
}

/** Outfits in the order the trip needs them. */
export function inTripOrder(outfits: OutfitView[]): OutfitView[] {
  return [...outfits].sort((a, b) => wornAt(a).localeCompare(wornAt(b)));
}

const shortDay = (day: string) => formatShortDay(day).split(",")[0];

/** The day a look is worn first, "Sat", or its name when it has no day. */
export const shortWhen = (outfit: OutfitView): string => {
  const day = outfit.plans[0]?.day ?? outfit.day;
  return day ? shortDay(day) : outfit.name;
};

/** What an outfit is for: "Sat · Skiing", and how many plans more. */
export function wornFor(
  outfit: OutfitView,
): { text: string; more: number } | null {
  const [first, ...rest] = outfit.plans;
  if (first) {
    // Without a name of its own it is already called by this plan, so the
    // line under it says when instead of saying the plan twice.
    const what = outfit.own_name
      ? first.title
      : first.start_time && formatTime(first.start_time);
    return {
      text: [shortDay(first.day), what].filter(Boolean).join(" · "),
      more: rest.length,
    };
  }
  const when = whenLabel(outfit);
  return when && when !== outfit.name ? { text: when, more: 0 } : null;
}

/**
 * The plans someone has nothing to wear for yet, in trip order. An outfit
 * that belongs to nobody in particular dresses everyone. Maybes, skipped
 * plans and kinds that never need an outfit are not counted as missing one.
 */
export function undressedPlans(
  activities: Activity[],
  outfits: OutfitView[],
  /** Whose: null when the household has not added any people. */
  person: Person | null,
  people: Person[],
): Activity[] {
  const known = new Set(people.map(({ id }) => id));
  const dresses = (outfit: Outfit) =>
    person === null ||
    outfit.person_id === person.id ||
    outfit.person_id === null ||
    !known.has(outfit.person_id);
  const covered = new Set(
    outfits
      .filter(dresses)
      .flatMap((outfit) => outfit.plans.map((plan) => plan.id)),
  );
  return activities
    .filter(
      (plan) =>
        plan.status !== "skipped" &&
        plan.status !== "idea" &&
        wantsOutfit(plan) &&
        !covered.has(plan.id),
    )
    .sort(
      (a, b) =>
        a.day.localeCompare(b.day) ||
        (a.start_time ?? "99").localeCompare(b.start_time ?? "99"),
    );
}
