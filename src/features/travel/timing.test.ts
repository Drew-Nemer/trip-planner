import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import {
  drivesNeeded,
  formatDrive,
  legKey,
  origins,
  planTimings,
  pointKey,
} from "./timing";

let count = 0;
function plan(fields: Partial<Activity>): Activity {
  count += 1;
  return {
    id: `plan-${count}`,
    space_id: "space",
    trip_id: "trip",
    title: "Plan",
    category: "activity",
    status: "planned",
    day: "2027-01-02",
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
    created_at: `2026-12-28T00:00:${String(count).padStart(2, "0")}Z`,
    ...fields,
  };
}

const LODGE = { lat: 44.4654, lon: -72.6874 };
const LUNCH = { lat: 44.47, lon: -72.7 };
const DINNER = { lat: 44.5, lon: -72.75 };

const lodge = plan({
  title: "Check in at Field Guide Lodge",
  category: "lodging",
  day: "2027-01-01",
  end_day: "2027-01-03",
  start_time: "15:00",
  ...LODGE,
});
const lunch = plan({
  title: "Lunch at Doc Ponds",
  start_time: "12:00",
  ...LUNCH,
});
const dinner = plan({
  title: "Dinner at Hen of the Wood",
  start_time: "19:00",
  ...DINNER,
});

const key = (from: object, to: object) =>
  legKey(pointKey(from as never), pointKey(to as never));

describe("origins", () => {
  it("starts the day's first outing from where you woke up", () => {
    expect(origins([lodge, lunch]).get(lunch.id)?.id).toBe(lodge.id);
  });

  it("goes from one plan to the next when they are close in time", () => {
    const coffee = plan({ title: "Coffee", start_time: "13:30", ...DINNER });
    expect(origins([lodge, lunch, coffee]).get(coffee.id)?.id).toBe(lunch.id);
  });

  it("goes back to the stay after a long gap", () => {
    expect(origins([lodge, lunch, dinner]).get(dinner.id)?.id).toBe(lodge.id);
  });

  it("says nothing after a long gap when there is no stay to go back to", () => {
    expect(origins([lunch, dinner]).has(dinner.id)).toBe(false);
  });

  it("starts a plan with no time from the stay, never from the card above", () => {
    const sometime = plan({ title: "Covered bridge", ...DINNER });
    expect(origins([lodge, lunch, sometime]).get(sometime.id)?.id).toBe(
      lodge.id,
    );
    expect(origins([lunch, sometime]).has(sometime.id)).toBe(false);
    const after = plan({ start_time: "13:00", ...LODGE });
    expect(origins([lunch, sometime, after]).get(after.id)?.id).toBe(lunch.id);
  });

  it("skips maybes, skipped plans and plans not found on the map", () => {
    const drinks = plan({ start_time: "17:30", ...LODGE });
    const maybe = plan({ start_time: "18:00", status: "idea", ...LUNCH });
    const lost = plan({ start_time: "18:30" });
    const found = origins([drinks, maybe, lost, dinner]);
    expect(found.get(dinner.id)?.id).toBe(drinks.id);
    expect(found.has(lost.id)).toBe(false);
  });

  it("has nothing to say about a plan at the same spot as the last", () => {
    const drinks = plan({ start_time: "12:45", ...LUNCH });
    expect(origins([lunch, drinks]).has(drinks.id)).toBe(false);
  });

  it("does not start a check-in day from the place being checked into", () => {
    const arrival = plan({ day: "2027-01-01", start_time: "12:00", ...LUNCH });
    expect(origins([lodge, arrival]).has(arrival.id)).toBe(false);
  });
});

describe("drivesNeeded", () => {
  it("lists each drive once", () => {
    const sunday = plan({ day: "2027-01-03", start_time: "10:00", ...LUNCH });
    expect(drivesNeeded([lodge, lunch, sunday])).toEqual([
      { origin: pointKey(LODGE), destination: pointKey(LUNCH) },
    ]);
  });
});

describe("origins on arrival day", () => {
  it("starts from the stay once checked in, however long after", () => {
    const firstDinner = plan({
      day: "2027-01-01",
      start_time: "19:30",
      ...DINNER,
    });
    expect(origins([lodge, firstDinner]).get(firstDinner.id)?.id).toBe(
      lodge.id,
    );
  });

  it("does not start from a stay that is not checked into yet", () => {
    const lunchOnTheWay = plan({
      day: "2027-01-01",
      start_time: "12:00",
      ...LUNCH,
    });
    expect(origins([lodge, lunchOnTheWay]).has(lunchOnTheWay.id)).toBe(false);
  });
});

describe("planTimings", () => {
  const drives = new Map([[key(LODGE, DINNER), 22]]);

  it("works back from the start: arrive five minutes early, on a round time", () => {
    const timing = planTimings([lodge, dinner], drives, 45, new Map()).get(
      dinner.id,
    );
    expect(timing).toEqual({
      travelMinutes: 22,
      from: "Field Guide Lodge",
      leaveBy: "18:30",
      getReadyBy: null,
      changing: false,
    });
  });

  it("adds a time to get ready when an outfit is picked", () => {
    const timing = planTimings(
      [lodge, dinner],
      drives,
      45,
      new Map([[dinner.id, new Set(["dinner look"])]]),
    ).get(dinner.id);
    expect(timing).toMatchObject({ getReadyBy: "17:45", changing: false });
  });

  it("allows a quick change when the outfit differs from the one already on", () => {
    const both = new Map([
      [key(LODGE, LUNCH), 10],
      [key(LODGE, DINNER), 22],
    ]);
    const timings = planTimings(
      [lodge, lunch, dinner],
      both,
      45,
      new Map([
        [lunch.id, new Set(["ski look"])],
        [dinner.id, new Set(["dinner look"])],
      ]),
    );
    expect(timings.get(lunch.id)).toMatchObject({
      getReadyBy: "11:00",
      changing: false,
    });
    expect(timings.get(dinner.id)).toMatchObject({
      leaveBy: "18:30",
      getReadyBy: "18:15",
      changing: true,
    });
  });

  it("allows nothing when the same outfit is already on", () => {
    const both = new Map([
      [key(LODGE, LUNCH), 10],
      [key(LODGE, DINNER), 22],
    ]);
    const same = new Set(["day look"]);
    const timing = planTimings(
      [lodge, lunch, dinner],
      both,
      45,
      new Map([
        [lunch.id, same],
        [dinner.id, same],
      ]),
    ).get(dinner.id);
    expect(timing).toMatchObject({ getReadyBy: null, changing: false });
  });

  it("gives the drive alone for a plan with no time", () => {
    const sometime = plan({ ...DINNER });
    const timing = planTimings([lodge, sometime], drives, 45, new Map()).get(
      sometime.id,
    );
    expect(timing).toMatchObject({ travelMinutes: 22, leaveBy: null });
  });

  it("says nothing until the drive is known, or when it looks like a wrong pin", () => {
    expect(planTimings([lodge, dinner], new Map(), 45, new Map()).size).toBe(0);
    const far = new Map([[key(LODGE, DINNER), 600]]);
    expect(planTimings([lodge, dinner], far, 45, new Map()).size).toBe(0);
  });

  it("does not put a leave time on the day before", () => {
    const early = plan({ start_time: "00:10", ...DINNER });
    const timing = planTimings([lodge, early], drives, 45, new Map()).get(
      early.id,
    );
    expect(timing?.leaveBy).toBeNull();
  });
});

describe("formatDrive", () => {
  it("reads like speech", () => {
    expect(formatDrive(18)).toBe("18 min");
    expect(formatDrive(60)).toBe("1 hr");
    expect(formatDrive(65)).toBe("1 hr 5 min");
    expect(formatDrive(0)).toBe("1 min");
  });
});
