/** Made-up plans for tests. Two towns, 180 miles apart, that are not real. */
import type { Activity } from "@/lib/database.types";

export const TRIP = { start_date: "2027-03-05", end_date: "2027-03-08" };
export const FRI = "2027-03-05";
export const SAT = "2027-03-06";
export const SUN = "2027-03-07";
export const MON = "2027-03-08";

/** Points in one valley, and one in another town. */
export const PLACES = {
  lodge: { lat: 44.5, lon: -72.7 },
  rink: { lat: 44.51, lon: -72.72 },
  /** About 20 km from the lodge. */
  summit: { lat: 44.62, lon: -72.9 },
  /** About 290 km from the lodge. */
  city: { lat: 42.0, lon: -72.0 },
  home: { lat: 41.0, lon: -73.0 },
};

let made = 0;

export function plan(fields: Partial<Activity> & { title: string }): Activity {
  made += 1;
  return {
    id: `plan-${made}`,
    space_id: "space",
    trip_id: "trip",
    category: "activity",
    status: "planned",
    day: SAT,
    start_time: null,
    end_time: null,
    end_day: null,
    location: "Main Street",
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
    spare_minutes: null,
    entry: null,
    entry_ready: false,
    goers: null,
    on_shelf: false,
    place_at: null,
    arrives_at: null,
    goes_to: null,
    skipped_from: null,
    cancel_day: null,
    cancel_time: null,
    created_at: `2026-12-28T00:00:${String(made % 60).padStart(2, "0")}Z`,
    ...fields,
  };
}

export const lodge = (fields: Partial<Activity> = {}) =>
  plan({
    title: "Check in at Pine Lodge",
    category: "lodging",
    status: "booked",
    confirmation: "PL-1",
    day: FRI,
    end_day: MON,
    start_time: "15:00",
    end_time: "11:00",
    ...PLACES.lodge,
    ...fields,
  });

export const skating = (fields: Partial<Activity> = {}) =>
  plan({
    title: "Skating",
    start_time: "17:30",
    end_time: "19:30",
    ...PLACES.rink,
    ...fields,
  });

export const dinner = (fields: Partial<Activity> = {}) =>
  plan({
    title: "Dinner",
    category: "food",
    start_time: "19:00",
    end_time: "20:30",
    ...PLACES.rink,
    ...fields,
  });
