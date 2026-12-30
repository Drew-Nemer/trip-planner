import { looseTimeStart } from "@/features/itinerary/loose-time";
import { toClock } from "@/features/itinerary/slots";
import type { NewPlan } from "./actions";
import { clockOf } from "./booking";
import { type Draft, partAt } from "./draft";
import { withoutArrival } from "./shorten";

/** A draft as `addPlan` saves it. */
export function newPlanFrom(draft: Draft): NewPlan {
  const { when, place } = draft;
  const getsIn = arrivalOf(draft);
  return {
    title: draft.title,
    category: draft.category,
    status: draft.status,
    travel_mode: draft.travelMode,
    goes_to: draft.goesTo,
    location: place?.choice.location ?? null,
    point: place?.point ?? null,
    day: draft.day,
    ...clockOf(draft),
    ...(draft.out !== null && { end_time: toClock(draft.out) }),
    ...(getsIn !== null && { end_time: toClock(getsIn) }),
    end_day: draft.until,
    place_at: placeAt(draft),
    beside: when && "by" in when ? when.by.says : null,
    notes: getsIn === null ? draft.note : withoutArrival(draft.note),
  };
}

/**
 * When a journey gets in, to save as its end: the app then asks when it
 * leaves. Null where what was picked since says something else.
 */
function arrivalOf(draft: Draft): number | null {
  const { arrives, category, length, when } = draft;
  if (arrives === null || category !== "travel" || !when) return null;
  if ("part" in when) return partAt(arrives) === when.part ? arrives : null;
  return "at" in when && length === null && when.at < arrives ? arrives : null;
}

/** Where a plan with no hour stands in its day: a journey, when it gets in. */
function placeAt({ when, arrives }: Draft): number | null {
  if (!when || !("part" in when)) return null;
  const start = when.after ?? looseTimeStart(when.part);
  return arrives !== null && partAt(arrives) === when.part ? arrives : start;
}
