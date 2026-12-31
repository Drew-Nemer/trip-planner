import { sendOnce } from "@/components/send-once";
import {
  addReadPlans,
  type ReadPlansAdded,
} from "@/features/confirmations/actions";
import type { ToSave } from "@/features/confirmations/again";
import { putBackPlans } from "@/features/itinerary/change-actions";
import { takeBack } from "./actions";

/** "2 plans are on your trip", or whose plan the booking went onto. */
function wordsFor({ added, filled }: ReadPlansAdded, one?: string): string {
  if (added.length > 0 && filled.length > 0) {
    return `${added.length} added, ${filled.length} filled in`;
  }
  if (filled.length > 0) {
    return filled.length === 1
      ? `${filled[0].title} is booked now`
      : `${filled.length} of your plans are booked now`;
  }
  if (added.length > 0) {
    return (
      one ??
      `${added.length} ${added.length === 1 ? "plan is" : "plans are"} on your trip`
    );
  }
  return "That was on your plan already";
}

/** Saves bookings. Returns what to say about them, and how to undo it all. */
export async function saveBookings(
  spaceKey: string,
  tripId: string,
  plans: ToSave[],
  /** What to say when it is one new plan. */
  one?: string,
): Promise<{ words: string; undo?: () => Promise<unknown> }> {
  const done = await sendOnce(tripId, plans, (ids) =>
    addReadPlans(
      spaceKey,
      tripId,
      plans.map((plan, at) => ({ ...plan, as: ids[at] })),
    ),
  );
  const { added, before } = done;
  const words = wordsFor(done, one);
  if (added.length === 0 && before.length === 0) return { words };
  return {
    words,
    undo: async () => {
      const [back] = await Promise.all([
        before.length > 0 && putBackPlans(spaceKey, before),
        added.length > 0 &&
          takeBack(spaceKey, tripId, { did: "added", ids: added }),
      ]);
      return back;
    },
  };
}
