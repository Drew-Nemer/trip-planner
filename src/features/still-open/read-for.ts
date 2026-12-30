import type { ReadPlan } from "@/features/confirmations/read";
import type { Activity, ActivityCategory } from "@/lib/database.types";
import { shareAWord } from "./names";

export type ReadFor = { plan: ReadPlan } | { problem: string };

const BOOKING_FOR: Record<ActivityCategory, string> = {
  travel: "a journey",
  lodging: "a place to stay",
  food: "a table",
  activity: "something to do",
  photo: "something to do",
  downtime: "something else",
  other: "something else",
};

/** What a booking is taken for when its words don't say what kind it is. */
const LOOSE = new Set<ActivityCategory>(["activity", "photo", "other"]);

function couldBe(plan: ActivityCategory, read: ActivityCategory): boolean {
  if (plan === read) return true;
  if (plan === "lodging" || read === "lodging") return false;
  return LOOSE.has(plan) || LOOSE.has(read);
}

/**
 * The booking in a paste or a picture that is this plan's: the one of its kind
 * on its day comes first, then the one with its name. She chose the plan, so
 * a ticket that doesn't say what kind it is will do as well.
 */
export function bestFor(
  plan: Pick<Activity, "category" | "title" | "day">,
  read: ReadPlan[],
): ReadPlan | null {
  const score = (one: ReadPlan) =>
    (one.category === plan.category ? 4 : 0) +
    (one.day === plan.day ? 2 : 0) +
    (shareAWord(plan.title, one.title) ? 1 : 0);
  return (
    read
      .filter(({ category }) => couldBe(plan.category, category))
      .toSorted((a, b) => score(b) - score(a))[0] ?? null
  );
}

/**
 * Reads the words of a confirmation for a plan that is there already, on the
 * phone. The reader is large, so it is only fetched once there is something to
 * read.
 */
export async function readFor(
  plan: Pick<Activity, "category" | "title" | "day">,
  raw: string,
  days: string[],
): Promise<ReadFor> {
  const [{ readBookings }, { saysCancelled }] = await Promise.all([
    import("@/features/confirmations/several"),
    import("@/features/confirmations/cancelled"),
  ]);
  const read = readBookings(raw, { from: days[0], to: days[days.length - 1] });
  if (read.length === 0) {
    return {
      problem:
        "No booking was found in that. Try the whole email, or a picture that shows the day and the name.",
    };
  }
  if (saysCancelled(raw)) {
    return {
      problem: "That says the booking is cancelled, so nothing was filled in.",
    };
  }
  const best = bestFor(plan, read);
  return best
    ? { plan: best }
    : {
        problem: `That is a booking for ${BOOKING_FOR[read[0].category]}. Close this and add it with the plus.`,
      };
}
