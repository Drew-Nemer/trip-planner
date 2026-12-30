import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DayList } from "@/features/day-list/day-list";
import { TripCalendar } from "@/features/schedule/trip-calendar";

// The weather is a nicety. When its service hangs, the plans don't wait.

const { afterwards, tables } = vi.hoisted(() => ({
  afterwards: [] as (() => unknown)[],
  tables: {} as Record<string, object[]>,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {}, io: async () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/server", () => ({
  after: (task: () => unknown) => afterwards.push(task),
}));
vi.mock("@/lib/visitor-clock", () => ({ visitorNow: async () => null }));
vi.mock("@/features/navigation/queries", () => ({ tripMenu: async () => [] }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (name: string) => {
      const rows = tables[name] ?? [];
      const answer = (data: unknown): object =>
        Object.assign(Promise.resolve({ data, error: null }), {
          ...Object.fromEntries(
            ["select", "eq", "is", "order", "overrideTypes"].map((step) => [
              step,
              () => answer(data),
            ]),
          ),
          single: () => answer(rows[0] ?? null),
          maybeSingle: () => answer(rows[0] ?? null),
        });
      return answer(rows);
    },
  }),
}));

const TRIP = "11111111-1111-4111-8111-111111111111";
const props = {
  spaceKey: "key",
  tripId: TRIP,
  days: 3 as const,
  day: undefined,
  who: undefined,
  show: "all" as const,
  withLooks: false,
  openOn: undefined,
  tools: null,
  add: null,
};
const PAGES: Record<string, () => Promise<unknown>> = {
  "the day list": () => DayList(props),
  "the calendar": () => TripCalendar(props),
};

let answered: number;
beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-30T17:00:00Z") });
  vi.stubEnv("SUPABASE_URL", "http://db");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "key");
  afterwards.length = 0;
  answered = 0;
  Object.assign(tables, {
    spaces: [{ id: "us", home: null }],
    trips: [
      {
        id: TRIP,
        name: "New Year",
        travel_mode: "drive",
        get_ready_minutes: 45,
        start_date: "2027-01-01",
        end_date: "2027-01-03",
      },
    ],
    stops: [{ id: "stowe", place: "Stowe, VT", arrive_on: "2027-01-01" }],
  });
  vi.stubGlobal("fetch", async () => {
    await new Promise((resolve) => setTimeout(resolve, 3500));
    answered += 1;
    return Response.json({ results: [] });
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test.each(
  Object.entries(PAGES),
)("%s comes without the weather while its service hangs", async (_, page) => {
  const begun = Date.now();
  let took: number | undefined;
  const drawn = page().then(() => {
    took = Date.now() - begun;
  });
  await vi.advanceTimersByTimeAsync(2000);
  expect(took).toBe(1500);
  await drawn;

  // The answer that comes late is waited for, so the next page can have it.
  expect(answered).toBe(0);
  const kept = Promise.all(afterwards.map((task) => task()));
  await vi.advanceTimersByTimeAsync(2000);
  await kept;
  expect(answered).toBeGreaterThan(0);
});
