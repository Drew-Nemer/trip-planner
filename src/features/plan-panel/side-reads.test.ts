import { beforeEach, expect, test, vi } from "vitest";
import { getTripChecks } from "@/features/itinerary/check-queries";
import { shapesFor } from "@/features/map/load-map";
import { listPhotos } from "@/features/photos/store";
import { readTripFacts } from "@/features/reminders/trip-facts";
import { getGround } from "@/features/travel/queries";

// What a page shows beside her plans may be missing for once. Her plans may not.

const { away, tables } = vi.hoisted(() => ({
  away: new Set<string>(),
  tables: {} as Record<string, object[]>,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {} }));
vi.mock("@/lib/visitor-clock", () => ({ visitorNow: async () => null }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (name: string) => {
      const rows = tables[name] ?? [];
      const answer = (data: unknown): object =>
        Object.assign(
          Promise.resolve(
            away.has(name)
              ? { data: null, error: { message: `${name} is away` } }
              : { data, error: null },
          ),
          {
            ...Object.fromEntries(
              ["select", "eq", "is", "not", "order", "overrideTypes"].map(
                (step) => [step, () => answer(data)],
              ),
            ),
            single: () => answer(rows[0] ?? null),
            maybeSingle: () => answer(rows[0] ?? null),
          },
        );
      return answer(rows);
    },
  }),
}));

const TRIP = "11111111-1111-4111-8111-111111111111";
const plan = (id: string, start_time: string, end_time: string) => ({
  id,
  title: id,
  category: "activity",
  status: "planned",
  day: "2027-01-02",
  start_time,
  end_time,
  end_day: null,
  location: null,
  lat: null,
  lon: null,
  goers: null,
  goes_to: null,
  travel_mode: null,
  on_shelf: false,
  place_at: null,
  leave_at: null,
  spare_minutes: null,
  travel_minutes: null,
  created_at: "2026-12-28T00:00:00Z",
});

beforeEach(() => {
  away.clear();
  vi.stubEnv("SUPABASE_URL", "http://db");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "key");
  vi.spyOn(console, "error").mockImplementation(() => {});
  Object.assign(tables, {
    spaces: [{ id: "us", home: null }],
    trips: [
      {
        id: TRIP,
        travel_mode: "drive",
        get_ready_minutes: 45,
        start_date: "2027-01-01",
        end_date: "2027-01-03",
      },
    ],
    activities: [
      plan("skating", "10:00:00", "12:00:00"),
      plan("museum", "11:00:00", "13:00:00"),
    ],
  });
});

test("photos, quiet checks and drives that can't be read are left out", async () => {
  for (const table of ["plan_photos", "quiet_checks", "travel_legs"])
    away.add(table);
  expect(await listPhotos("key", TRIP)).toEqual(new Map());
  const { findings, fine } = await getTripChecks("key", TRIP);
  expect(findings).not.toEqual([]);
  expect(fine).toEqual([]);
  const { ground, known } = await getGround("key", TRIP);
  expect(ground.plans).toHaveLength(2);
  expect(known.drives).toEqual(new Map());
  expect(await shapesFor("key", [])).toEqual({});
  expect(console.error).toHaveBeenCalledWith(
    "Quiet checks could not be read:",
    "quiet_checks is away",
  );
});

test.each([
  "trips",
  "activities",
  "people",
])("%s that can't be read are never shown as none", async (table) => {
  away.add(table);
  await expect(getTripChecks("key", TRIP)).rejects.toThrow("is away");
});

test("reminders stay as they were when the drives can't be read", async () => {
  away.add("travel_legs");
  await expect(readTripFacts("key", TRIP, null)).rejects.toThrow("is away");
});
