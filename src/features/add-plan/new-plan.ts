import { looseTimeStart } from "@/features/itinerary/loose-time";
import type { NewPlan } from "./actions";
import { clockOf } from "./booking";
import type { Draft } from "./draft";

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
    end_day: draft.until,
    place_at: when && "part" in when ? looseTimeStart(when.part) : null,
    beside: when && "by" in when ? when.by.says : null,
  };
}
