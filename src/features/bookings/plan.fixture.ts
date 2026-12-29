import { plan as made } from "@/features/itinerary/test-plans";
import type { Activity } from "@/lib/database.types";

/** A made-up plan for tests: booked for a Friday, with what the test says. */
export const plan = (over: Partial<Activity>): Activity =>
  made({
    title: "Something",
    status: "booked",
    day: "2027-01-01",
    location: null,
    ...over,
  });
