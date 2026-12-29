import type { Activity } from "@/lib/database.types";

let made = 0;

/** A made-up plan for tests: a Friday activity, with what the test says. */
export function plan(over: Partial<Activity>): Activity {
  made += 1;
  return {
    id: `plan-${made}`,
    space_id: "space",
    trip_id: "trip",
    title: "Something",
    category: "activity",
    status: "booked",
    day: "2027-01-01",
    start_time: null,
    end_time: null,
    end_day: null,
    location: null,
    url: null,
    phone: null,
    confirmation: null,
    cost: null,
    notes: null,
    lat: null,
    lon: null,
    located_as: null,
    travel_mode: null,
    travel_minutes: null,
    leave_at: null,
    entry: null,
    entry_ready: false,
    created_at: `2026-12-01T00:00:${String(made % 60).padStart(2, "0")}Z`,
    ...over,
  };
}
