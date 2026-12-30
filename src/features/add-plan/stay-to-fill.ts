import type { Inserted } from "@/features/itinerary/insert-plan";
import type { Stay } from "@/features/stay/fill";
import type { Activity } from "@/lib/database.types";
import type { NewPlan } from "./actions";

/** A stay that was just saved, as much as a confirmation is held against. */
export type StayToFill = Stay & Pick<Activity, "id" | "category" | "day">;

/** The booked stay a new plan is, whose confirmation is worth asking for. */
export function stayToFill(plan: NewPlan, did: Inserted): StayToFill | null {
  const { title, category, status, day } = plan;
  if (category !== "lodging" || status !== "booked" || !day) return null;
  if (did.did !== "added" || !plan.end_day) return null;
  return {
    id: did.ids[0],
    category,
    title,
    status,
    day,
    end_day: plan.end_day,
    start_time: plan.start_time,
    end_time: plan.end_time,
    location: plan.location,
    notes: plan.notes,
    confirmation: null,
    phone: null,
    url: null,
    cancel_day: null,
    cancel_time: null,
  };
}
