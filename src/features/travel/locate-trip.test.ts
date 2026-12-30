import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { locateTrip } from "./locate-trip";

type Row = Record<string, unknown>;
const { tables } = vi.hoisted(() => ({ tables: {} as Record<string, Row[]> }));

vi.mock("server-only", () => ({}));
vi.mock("@/features/reminders/refresh", () => ({ refreshReminders: vi.fn() }));
// The little of the database that is asked for here: whole tables, one row
// changed by its id, and one row added.
vi.mock("@/lib/db", () => ({
  unwrap: ({ data }: { data: unknown }) => data,
  db: () => ({
    from: (name: string) => {
      const answer = (data: unknown) => {
        const asked = Object.assign(Promise.resolve({ data }), {
          eq: () => asked,
          maybeSingle: () => answer((data as Row[])[0] ?? null),
        });
        return asked;
      };
      return {
        select: () => answer([...tables[name]]),
        update: (changes: Row) => ({
          eq: (_: string, id: string) => {
            for (const row of tables[name])
              if (row.id === id) Object.assign(row, changes);
            return answer(null);
          },
        }),
        upsert: (row: Row) => {
          tables[name].push(row);
          return answer(null);
        },
      };
    },
  }),
}));

/** One plan an hour, each at an address of its own. */
const plans = (...addresses: string[]) =>
  addresses.map((location, index) => ({
    id: location,
    title: location,
    location,
    category: "activity",
    status: "planned",
    day: "2027-01-01",
    start_time: `${String(8 + index).padStart(2, "0")}:00:00`,
    end_day: null,
    end_time: null,
    travel_mode: null,
    goes_to: null,
    goers: null,
    on_shelf: false,
    located_as: null,
    lat: null,
    lon: null,
    created_at: "2026-12-28T00:00:00Z",
  }));

let asked: { map: string[]; roads: string[] };
let logged: string;
/** What the two services say, instead of finding everything. */
let onMap: (query: string) => Response | undefined;
let onRoad: (points: string[]) => Response | undefined;

beforeEach(() => {
  vi.useFakeTimers();
  asked = { map: [], roads: [] };
  logged = "";
  onMap = () => undefined;
  onRoad = () => undefined;
  vi.spyOn(console, "error").mockImplementation((...words) => {
    logged += words.join(" ");
  });
  Object.assign(tables, {
    spaces: [{ id: "us", home: null, home_located_as: null }],
    trips: [
      {
        id: "trip",
        space_id: "us",
        travel_mode: "drive",
        start_date: "2027-01-01",
        end_date: "2027-01-01",
      },
    ],
    stops: [],
    people: [],
    travel_legs: [],
  });
  vi.stubGlobal("fetch", async (url: URL) => {
    if (url.hostname.startsWith("nominatim")) {
      const query = url.searchParams.get("q") ?? "";
      asked.map.push(query);
      // "3 Pine Road" is found three tenths of a degree north.
      const north = 44 + Number.parseInt(query, 10) / 10;
      return (
        onMap(query) ?? Response.json([{ lat: String(north), lon: "-72.5" }])
      );
    }
    const way = url.pathname.split("/").at(-1) ?? "";
    asked.roads.push(way);
    return (
      onRoad(way.split(";")) ??
      Response.json({ code: "Ok", routes: [{ duration: 900, distance: 9000 }] })
    );
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function lookUp(trip = "trip") {
  const done = locateTrip("key", trip);
  await vi.runAllTimersAsync();
  await done;
}
const found = () =>
  tables.activities.filter(({ lat }) => lat !== null).map(({ id }) => id);

test("no road between two plans leaves the others their drive", async () => {
  tables.activities = plans("60 Fjord Way", "2 Pine Road", "3 Pine Road");
  // As the routing service really says it.
  onRoad = (points) =>
    points.some((point) => point.endsWith(",50"))
      ? Response.json({ code: "NoRoute" }, { status: 400 })
      : undefined;
  await lookUp();
  const ways = tables.travel_legs.map(
    (leg) => `${leg.origin} ${leg.destination}`,
  );
  expect(ways.some((way) => /44\.2.* 44\.3/.test(way))).toBe(true);
  expect(ways.some((way) => way.includes("50.0"))).toBe(false);

  // That there is no road is known now, and not asked again.
  asked.roads = [];
  await lookUp();
  expect(asked.roads).toEqual([]);
});

test("one address that fails leaves the others found, and is tried again", async () => {
  tables.activities = plans("1 Pine Road", "2 Pine Road", "3 Pine Road");
  let failures = 0;
  onMap = (query) =>
    query.startsWith("1") && failures++ === 0
      ? new Response("busy", { status: 503 })
      : undefined;
  await lookUp();
  expect(found()).toEqual(["1 Pine Road", "2 Pine Road", "3 Pine Road"]);
  expect(asked.map).toHaveLength(4);
  expect(logged).toContain("answered 503");
  expect(logged).not.toContain("Pine");
});

test("a service that is away is left alone, and nothing is kept as its answer", async () => {
  tables.activities = plans("1 Oak Road", "2 Oak Road", "3 Oak Road");
  onMap = () => new Response("too many", { status: 429 });
  await lookUp();
  expect(asked.map).toHaveLength(2);
  expect(tables.activities.map(({ located_as }) => located_as)).toEqual([
    null,
    null,
    null,
  ]);

  onMap = () => undefined;
  onRoad = () => new Response("down", { status: 502 });
  await lookUp();
  expect(found()).toHaveLength(3);
  expect(asked.roads).toHaveLength(2);
  expect(tables.travel_legs).toEqual([]);

  onRoad = () => undefined;
  await lookUp();
  expect(tables.travel_legs.length).toBeGreaterThan(1);
});

test("a whole itinerary pasted at once is found without another change", async () => {
  tables.activities = plans(
    ...Array.from({ length: 12 }, (_, index) => `${index + 1} Elm Road`),
  );
  await lookUp();
  expect(found()).toHaveLength(12);
  expect(tables.travel_legs.length).toBeGreaterThanOrEqual(11);
});
