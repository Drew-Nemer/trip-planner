import { describe, expect, it } from "vitest";
import { stopsOf } from "@/features/board/stops";
import { momentOf } from "@/features/days/moments";
import { needsOf } from "@/features/days/needs";
import { buildItinerary } from "@/features/itinerary/days";
import { leavingsOf } from "@/features/leaving/leavings";
import type { Said } from "@/features/leaving/steps";
import { whereInDay } from "@/features/now/where";
import type { Activity } from "@/lib/database.types";
import { arrivesAt, isArrival } from "./arrival";
import { planTimings } from "./timing";

const FRI = "2027-01-01";
const SUN = "2027-01-03";

const plan = (title: string, over: Partial<Activity>) =>
  ({
    id: title,
    title,
    category: "travel",
    status: "planned",
    day: FRI,
    start_time: null,
    end_time: null,
    end_day: null,
    leave_at: null,
    location: null,
    lat: null,
    lon: null,
    arrives_at: null,
    travel_mode: null,
    travel_minutes: null,
    spare_minutes: null,
    confirmation: null,
    notes: null,
    goes_to: null,
    place_at: null,
    on_shelf: false,
    created_at: "2026-12-01T00:00:00Z",
    ...over,
  }) as Activity;

describe("a journey whose only time is when it gets in", () => {
  const at = (title: string, over: Partial<Activity> = {}) =>
    isArrival(plan(title, { start_time: "14:40:00", ...over }));

  it("is told by its name", () => {
    for (const title of [
      "Coach arrives in Dorset",
      "Arrive in Dorset",
      "Arrival in Dorset",
      "Coach from Boston arrives in Dorset",
      "Train arriving Dorset",
      "Flight arrival",
      "Bus gets in to Dorset",
      "Flight lands in Denver",
      "Flight lands",
      "Coach pulls in",
      "Coach is due in Dorset",
      "Coach gets back to Dorset",
      "Train gets us home",
      "Flight touches down",
    ]) {
      expect(at(title), title).toBe(true);
    }
    for (const title of [
      "Coach to Dorset",
      "Taxi on arrival",
      "Taxi after we arrive",
      "Shuttle from arrivals",
      "Ferry to Lands End",
      "Bus upon our arrival",
      "Taxi once the flight lands",
      "Shuttle after the bus gets in",
      "Get back to the lodge",
    ]) {
      expect(at(title), title).toBe(false);
    }
    expect(at("Arrive at the gallery", { category: "activity" })).toBe(false);
  });

  it("is no longer one with a time on either side", () => {
    const times = { start_time: "09:30:00", end_time: "14:40:00" };
    expect(at("Coach arrives in Dorset", times)).toBe(false);
    expect(arrivesAt(plan("Coach to Dorset", times))).toBe(null);
    expect(arrivesAt(plan("Coach to Dorset", { end_time: "14:40:00" }))).toBe(
      "14:40:00",
    );
    expect(arrivesAt(plan("Dinner", { category: "food", ...times }))).toBe(
      null,
    );
  });
});

const lodge = plan("Pine Lodge", {
  category: "lodging",
  status: "booked",
  start_time: "15:00:00",
  end_day: SUN,
});
const home = plan("Ride home", { day: SUN, place_at: 15 * 60 });

/** What the day page says at one moment, with nothing answered yet. */
function dayAt(coach: Activity, stamp: string, said: Said[] = []) {
  const trip = {
    id: "trip",
    start_date: FRI,
    end_date: SUN,
    repacking_since: null,
  };
  const [today, clock] = stamp.split("T");
  const [hours, minutes] = clock.split(":").map(Number);
  const now = { today, minutes: hours * 60 + minutes };
  const plans = [coach, lodge, home];
  const timings = planTimings(plans, new Map(), 60, new Map());
  const where = whereInDay({ trip, plans, timings, now: stamp, said });
  const days = stopsOf(buildItinerary(trip, plans), [], null).map((day) => ({
    ...day,
    tonight: null,
  }));
  const shown = days.find(({ day }) => day === today);
  const moment =
    shown && momentOf(shown, { now, where }, { trip, plans, timings });
  const needs = needsOf({
    trip,
    now,
    where,
    who: { id: "her", days, plans, links: { outfits: "" } },
    looks: {},
    today: moment ?? null,
    leavings: leavingsOf(trip, plans, [], timings).map((leaving) => ({
      ...leaving,
      done: false,
      tonight: 0,
      last: 0,
    })),
    said,
    leavingHref: (day) => `/leaving/${day}`,
    townOn: () => undefined,
    todos: [],
    checks: 0,
    hasPlace: true,
    weather: null,
  }).filter(({ id }) => !id.startsWith("look"));
  return {
    heading: moment && [moment.heading?.name, ...moment.lines].join(", "),
    needs: needs.map(({ title, line }) => [title, line].join(": ")),
    acts: needs.map(({ act }) => act),
  };
}

const NAMED = plan("Coach arrives in Dorset", { start_time: "14:40:00" });
const ENDS = plan("Coach to Dorset", { end_time: "14:40:00", place_at: 420 });

describe.each([
  ["by its name", NAMED],
  ["by its end", ENDS],
])("the day of a coach known to arrive %s", (_, coach) => {
  const asks = "When does the coach leave?: It arrives at 2:40 PM";

  it("asks when it leaves and never says when to go", () => {
    expect(dayAt(coach, "2026-12-31T19:00").needs).toEqual([
      asks,
      "You leave tomorrow: A look around before bed",
    ]);
    for (const time of ["00:10", "08:00", "11:59", "14:39"]) {
      const { heading, needs, acts } = dayAt(coach, `${FRI}T${time}`);
      expect(heading).toBe(`${coach.title}, Arrives 2:40 PM`);
      expect(needs).toEqual([asks, "Leaving home: "]);
      expect(acts[0]).toEqual({ does: "open", plan: coach.id, view: "when" });
    }
  });

  it("is over when it gets in, and then it is about the room", () => {
    const after = dayAt(coach, `${FRI}T14:45`);
    expect(after.heading).toBe("Pine Lodge, Check in, 3 PM");
    expect(after.needs).toEqual([]);
    for (const time of ["15:00", "18:30"]) {
      const { needs } = dayAt(coach, `${FRI}T${time}`);
      expect(needs[0]).toContain("Checked in?");
      expect(needs.join()).not.toContain("Leaving home");
    }
  });

  it("stops asking once she is on board", () => {
    const said = [{ plan_id: coach.id, step: "board", leave_on: FRI }];
    const { needs } = dayAt(coach, `${FRI}T11:00`, said as Said[]);
    expect(needs).toEqual(["Leaving home: "]);
  });

  it("goes by the time to leave as soon as there is one", () => {
    const known = { ...coach, leave_at: "08:30:00" };
    expect(dayAt(known, "2026-12-31T19:00").needs[0]).toContain(
      "You leave tomorrow at 8:30 AM",
    );
    const { heading, needs } = dayAt(known, `${FRI}T07:00`);
    expect(heading).toContain("Leave by 8:30");
    expect(needs.join()).toContain("Leave by 8:30 AM");
    expect(needs.join()).not.toContain("When does");
  });
});

it("knows the coach's own time is not when to walk out of the door", () => {
  const known = { ...ENDS, start_time: "09:30:00", place_at: null };
  expect(dayAt(known, "2026-12-31T19:00").needs).toEqual([
    "You leave tomorrow: Coach leaves at 9:30 AM",
  ]);
  expect(dayAt(known, `${FRI}T08:00`).needs).toEqual([
    "Leaving home: Coach leaves at 9:30 AM",
  ]);
  expect(dayAt(known, `${FRI}T09:31`).needs).toEqual([]);
  const { needs } = dayAt(known, `${FRI}T15:00`);
  expect(needs).toEqual(["Checked in?: Pine Lodge"]);
  expect(dayAt(known, `${FRI}T08:00`).heading).toBe("Coach to Dorset, 9:30 AM");
  // Named after its arrival, the hour has to say that it is the other one.
  const named = { ...known, title: NAMED.title };
  expect(dayAt(named, `${FRI}T08:00`).heading).toBe(
    "Coach arrives in Dorset, Leaves 9:30 AM",
  );
});

it("leaves the last look alone once nobody answered on the last day", () => {
  const cards = (time: string) => dayAt(ENDS, `${SUN}T${time}`).needs.join();
  expect(cards("09:00")).toContain("Leaving Pine Lodge");
  expect(cards("11:30")).toContain("Checked out?");
  for (const time of ["13:30", "16:00", "20:30"]) {
    expect(cards(time)).toBe("");
  }
});

it("does not count back from an arrival to a made-up time to leave", () => {
  const typed = { ...NAMED, travel_minutes: 25 };
  const timings = (one: Activity) =>
    planTimings([one, lodge], new Map(), 60, new Map()).get(one.id);
  expect(timings(typed)).toBeUndefined();
  expect(timings({ ...NAMED, leave_at: "09:30:00" })?.leaveBy).toBe("09:30");
  // By car the way there does say when to go.
  const drive = plan("Arrive in Dorset", {
    start_time: "14:40:00",
    travel_mode: "drive",
    travel_minutes: 200,
  });
  expect(timings(drive)?.leaveBy).toBe("11:10");
});
