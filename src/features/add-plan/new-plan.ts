import { looseTimeStart } from "@/features/itinerary/loose-time";
import { toClock } from "@/features/itinerary/slots";
import type { NewPlan } from "./actions";
import { clockOf } from "./booking";
import { type Draft, partAt } from "./draft";

/** A draft as `addPlan` saves it. */
export function newPlanFrom(draft: Draft): NewPlan {
  const { when, place } = draft;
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
    end_day: draft.until,
    place_at: placeAt(draft),
    beside: when && "by" in when ? when.by.says : null,
    notes: draft.note,
  };
}

/** Where a plan with no hour stands in its day: a journey, when it gets in. */
function placeAt({ when, arrives }: Draft): number | null {
  if (!when || !("part" in when)) return null;
  const start = when.after ?? looseTimeStart(when.part);
  return arrives !== null && partAt(arrives) === when.part ? arrives : start;
}
