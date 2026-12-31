import { changePlan, putBackPlans } from "@/features/itinerary/change-actions";
import { toClock } from "@/features/itinerary/slots";
import type { Activity } from "@/lib/database.types";
import { formatTime, formatWeekday } from "@/lib/dates";
import type { Draft } from "./draft";
import { dayOfSide, type StaySide, stayNotes } from "./of-stay";
import type { Saved } from "./way";

/** Saves "check in at 3" as the hour of the stay it is about. */
export async function saveOnStay(
  spaceKey: string,
  { stay, side }: { stay: Activity; side: StaySide },
  { when, note }: Pick<Draft, "when" | "note">,
): Promise<Saved> {
  const what = `Check-${side} at ${stay.title} is on ${formatWeekday(dayOfSide(stay, side))}`;
  // The stay itself is their check-in and check-out, so there is no more to do.
  const at = when && "at" in when ? toClock(when.at) : null;
  const more = stayNotes(stay.notes, note);
  if (!at && !more.notes) return { words: what };
  const did = await changePlan(
    spaceKey,
    stay.id,
    {
      ...(at && (side === "in" ? { start_time: at } : { end_time: at })),
      ...more,
    },
    undefined,
    stay.notes ?? "",
  );
  if (!did.ok) throw new Error(did.error);
  return {
    words: `${what}${at ? ` at ${formatTime(at)}` : ""}${more.notes ? ", with your note" : ""}`,
    undo: () => putBackPlans(spaceKey, did.before),
  };
}
