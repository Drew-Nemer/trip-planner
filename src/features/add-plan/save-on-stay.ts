import { changePlan, putBackPlans } from "@/features/itinerary/change-actions";
import { toClock } from "@/features/itinerary/slots";
import type { Activity } from "@/lib/database.types";
import { formatTime, formatWeekday } from "@/lib/dates";
import type { When } from "./draft";
import { dayOfSide, type StaySide } from "./of-stay";
import type { Saved } from "./way";

/** Saves "check in at 3" as the hour of the stay it is about. */
export async function saveOnStay(
  spaceKey: string,
  { stay, side }: { stay: Activity; side: StaySide },
  when: When | null,
): Promise<Saved> {
  const what = `Check-${side} at ${stay.title} is on ${formatWeekday(dayOfSide(stay, side))}`;
  // The stay itself is their check-in and check-out, so there is no more to do.
  if (!when || !("at" in when)) return { words: what };
  const at = toClock(when.at);
  const did = await changePlan(
    spaceKey,
    stay.id,
    side === "in" ? { start_time: at } : { end_time: at },
  );
  if (!did.ok) throw new Error(did.error);
  return {
    words: `${what} at ${formatTime(at)}`,
    undo: () => putBackPlans(spaceKey, did.before),
  };
}
