import { describe, expect, it } from "vitest";
import { apartFor } from "@/features/who-goes/who-goes";
import type { Activity } from "@/lib/database.types";
import { farWords } from "./far";
import {
  drivesNeeded,
  formatDrive,
  legKey,
  origins,
  planTimings,
  pointKey,
  wayWords,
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
    const lost = plan({ start_time: "18:25" });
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

describe("where a way starts", () => {
  const ride = plan({
    title: "Ride back to the lodge",
    category: "travel",
    travel_mode: "ride",
    start_time: "18:00",
    end_time: "18:30",
    ...LODGE,
  });
  const roads = new Map([
    [key(LODGE, DINNER), 7],
    [key(LUNCH, DINNER), 7],
  ]);
  const from = (one: Activity) =>
    planTimings([lodge, one, dinner], roads, 45, new Map()).get(dinner.id);

  it("names the stay a ride has brought them back to", () => {
    expect(from(ride)).toMatchObject({
      from: "Field Guide Lodge",
      fromId: ride.id,
    });
  });

  it("names the place a ride has brought them to", () => {
    const there = { ...ride, title: "Ride to the rink", ...LUNCH };
    expect(from({ ...there, location: "Harbor Rink, 12 Dock Street" })).toEqual(
      expect.objectContaining({ from: "Harbor Rink", fromId: ride.id }),
    );
    // Nothing better is known.
    expect(from(there)?.from).toBe("Ride to the rink");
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

  it("works back from the start: the drive and ten minutes to spare, on a round time", () => {
    const timing = planTimings([lodge, dinner], drives, 45, new Map()).get(
      dinner.id,
    );
    expect(timing).toEqual({
      travelMinutes: 22,
      guess: false,
      spareMinutes: 10,
      departs: null,
      from: "Field Guide Lodge",
      fromId: lodge.id,
      leaveBy: "18:25",
      getReadyBy: null,
      changing: false,
      mode: "drive",
      locked: false,
      far: expect.objectContaining({ guess: true }),
    });
  });

  it("says how far it is by the road, also with a journey time of their own", () => {
    const roads = new Map([[key(LODGE, DINNER), 16_093]]);
    const farTo = (fields: Partial<Activity>) =>
      planTimings(
        [lodge, { ...dinner, ...fields }],
        drives,
        45,
        new Map(),
        "drive",
        null,
        undefined,
        undefined,
        roads,
      ).get(dinner.id)?.far;
    expect(farWords(farTo({}))).toBe("10 miles");
    expect(farWords(farTo({ travel_minutes: 35 }))).toBe("10 miles");
    expect(farTo({ travel_minutes: 35, travel_mode: "train" })).toBeNull();
    // Without a place there is nothing to measure, only what was typed.
    expect(farTo({ travel_minutes: 35, lat: null, lon: null })).toBeNull();
  });

  it("adds a time to get ready when an outfit is picked", () => {
    const timing = planTimings(
      [lodge, dinner],
      drives,
      45,
      new Map([[dinner.id, new Set(["dinner look"])]]),
    ).get(dinner.id);
    expect(timing).toMatchObject({ getReadyBy: "17:40", changing: false });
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
      getReadyBy: "10:55",
      changing: false,
    });
    expect(timings.get(dinner.id)).toMatchObject({
      leaveBy: "18:25",
      getReadyBy: "18:10",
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

  it("leaves getting ready to the traveller's own plan for it", () => {
    const readyBy = (...others: Activity[]) =>
      planTimings(
        [lodge, ...others, dinner],
        drives,
        45,
        new Map([[dinner.id, new Set(["dinner look"])]]),
      ).get(dinner.id)?.getReadyBy;
    const own = plan({
      title: "Get ready for dinner",
      category: "downtime",
      start_time: "17:30",
    });
    expect(readyBy(own)).toBeNull();
    expect(readyBy({ ...own, status: "skipped" })).toBe("17:40");
    // One before something else that day was for that, not for dinner.
    const drinks = plan({ title: "Drinks", start_time: "18:00" });
    expect(readyBy(own, drinks)).toBe("17:40");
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

  it("gives a drive that is the plan itself no drive of its own", () => {
    const toDinner = plan({
      title: "Drive to the coast",
      category: "travel",
      travel_mode: "drive",
      travel_minutes: 345,
      start_time: "10:00",
      end_time: "15:45",
      ...DINNER,
    });
    const looks = new Map([[toDinner.id, new Set(["road look"])]]);
    const day = [lodge, toDinner];
    expect(planTimings(day, drives, 45, looks).size).toBe(0);
    expect(
      drivesNeeded([lodge, { ...toDinner, travel_minutes: null }]),
    ).toEqual([]);
    // A train still has to be reached, and so does the lodge at night.
    const train = { ...toDinner, travel_mode: "train" as const };
    expect(
      planTimings([lodge, { ...train, travel_minutes: 15 }], drives, 45, looks)
        .size,
    ).toBe(1);
  });

  it("does not put a leave time on the day before", () => {
    const early = plan({ start_time: "00:10", ...DINNER });
    const timing = planTimings([lodge, early], drives, 45, new Map()).get(
      early.id,
    );
    expect(timing?.leaveBy).toBeNull();
  });
});

describe("planTimings by other ways of travelling", () => {
  const drives = new Map([[key(LODGE, DINNER), 22]]);
  const timing = (fields: object, tripMode?: "shuttle" | "train" | "walk") =>
    planTimings(
      [lodge, { ...dinner, ...fields }],
      drives,
      45,
      new Map(),
      tripMode,
    ).get(dinner.id);

  it("shows the road time for a shuttle but leaves the leave time to its timetable", () => {
    expect(timing({ travel_mode: "shuttle" })).toMatchObject({
      travelMinutes: 22,
      leaveBy: null,
      mode: "shuttle",
      locked: false,
    });
  });

  it("works back for a taxi as for a car", () => {
    expect(timing({ travel_mode: "ride" })).toMatchObject({
      travelMinutes: 22,
      leaveBy: "18:25",
      mode: "ride",
    });
  });

  it("guesses nothing for a train, a plane or a walk too long to be one", () => {
    expect(timing({ travel_mode: "train" })).toBeUndefined();
    expect(timing({ travel_mode: "plane" })).toBeUndefined();
    expect(timing({ travel_mode: "walk" })).toBeUndefined();
  });

  it("follows the trip's usual way unless the plan says otherwise", () => {
    expect(timing({}, "shuttle")?.mode).toBe("shuttle");
    expect(timing({}, "train")).toBeUndefined();
    expect(timing({ travel_mode: "drive" }, "train")?.leaveBy).toBe("18:25");
  });

  it("uses a locked journey time in place of the estimate, for any way", () => {
    expect(timing({ travel_mode: "shuttle", travel_minutes: 30 })).toEqual({
      travelMinutes: 30,
      guess: false,
      spareMinutes: 10,
      departs: null,
      from: "Field Guide Lodge",
      fromId: lodge.id,
      leaveBy: "18:20",
      getReadyBy: null,
      changing: false,
      mode: "shuttle",
      locked: true,
      far: expect.objectContaining({ guess: true }),
    });
    expect(timing({ travel_mode: "walk", travel_minutes: 10 })?.leaveBy).toBe(
      "18:45",
    );
  });

  it("keeps a locked leave time exactly as typed", () => {
    expect(timing({ travel_mode: "shuttle", leave_at: "18:12" })).toMatchObject(
      { travelMinutes: 48, leaveBy: "18:12", locked: true },
    );
    // Both locked: neither is recalculated.
    expect(
      timing({ travel_mode: "train", leave_at: "17:40", travel_minutes: 55 }),
    ).toMatchObject({ travelMinutes: 55, leaveBy: "17:40" });
  });

  it("ignores a leave time that is after the plan starts", () => {
    expect(timing({ leave_at: "19:30" })?.leaveBy).toBe("18:25");
  });

  it("counts getting ready back from a locked leave time", () => {
    const worn = new Map([[dinner.id, new Set(["outfit"])]]);
    const locked = { ...dinner, travel_mode: "shuttle", leave_at: "18:10" };
    expect(
      planTimings([lodge, locked as never], drives, 45, worn).get(dinner.id)
        ?.getReadyBy,
    ).toBe("17:25");
  });

  it("shows locked times for a plan that is not on the map", () => {
    const train = plan({
      title: "Train home",
      category: "travel",
      day: "2027-01-03",
      start_time: "13:25",
      leave_at: "12:40",
    });
    expect(
      planTimings([lodge, train], new Map(), 45, new Map()).get(train.id),
    ).toMatchObject({
      travelMinutes: 45,
      from: "Field Guide Lodge",
      leaveBy: "12:40",
      locked: true,
    });
    const alone = plan({ start_time: "09:00", travel_minutes: 20 });
    expect(
      planTimings([alone], new Map(), 45, new Map()).get(alone.id)?.from,
    ).toBe("where you are");
  });

  it("never names waking up or getting ready as where a journey starts", () => {
    const wakeUp = plan({
      title: "Wake up",
      category: "downtime",
      start_time: "07:00",
    });
    const skiing = plan({
      title: "Skiing",
      start_time: "09:30",
      travel_mode: "shuttle",
      travel_minutes: 25,
    });
    expect(
      planTimings([lodge, wakeUp, skiing], new Map(), 45, new Map()).get(
        skiing.id,
      )?.from,
    ).toBe("Field Guide Lodge");
    expect(
      planTimings([wakeUp, skiing], new Map(), 45, new Map()).get(skiing.id)
        ?.from,
    ).toBe("where you are");
  });
});

describe("the way back to the stay", () => {
  const SKI = { lat: 44.5303, lon: -72.7814 };
  const ski = plan({ title: "Ski at Stowe", start_time: "09:00", ...SKI });
  const back = plan({
    title: "Back to Field Guide Lodge",
    category: "travel",
    ...LODGE,
  });

  it("starts from the day's last plan, however long ago that began", () => {
    expect(origins([lodge, ski, back]).get(back.id)?.id).toBe(ski.id);
    const timing = planTimings(
      [lodge, ski, back],
      new Map([[key(SKI, LODGE), 24]]),
      45,
      new Map(),
    ).get(back.id);
    expect(timing).toMatchObject({
      travelMinutes: 24,
      from: "Ski at Stowe",
      leaveBy: null,
    });
  });

  it("is never reached from the stay it is going to", () => {
    expect(origins([lodge, back]).get(back.id)).toBeUndefined();
    const wake = plan({ title: "Wake up", category: "downtime" });
    expect(origins([lodge, wake, back]).get(back.id)).toBeUndefined();
  });

  it("works back from an arrival time when it has one", () => {
    const timed = { ...back, id: "back-timed", start_time: "16:30" };
    const timing = planTimings(
      [lodge, ski, timed],
      new Map([[key(SKI, LODGE), 24]]),
      45,
      new Map(),
    ).get(timed.id);
    expect(timing).toMatchObject({ from: "Ski at Stowe", leaveBy: "16:05" });
  });

  it("names the stay, not the trip back, as where the next plan starts", () => {
    const timed = { ...back, id: "back-early", start_time: "16:30" };
    const timing = planTimings(
      [lodge, ski, timed, dinner],
      new Map([
        [key(SKI, LODGE), 24],
        [key(LODGE, DINNER), 18],
      ]),
      45,
      new Map(),
    ).get(dinner.id);
    expect(timing?.from).toBe("Field Guide Lodge");
  });

  it("asks for the drive back", () => {
    expect(drivesNeeded([lodge, ski, back])).toContainEqual({
      origin: pointKey(SKI),
      destination: pointKey(LODGE),
    });
  });
});

describe("drivesNeeded by other ways of travelling", () => {
  it("asks for no drive when the plan is not reached by road", () => {
    expect(drivesNeeded([lodge, { ...lunch, travel_mode: "walk" }])).toEqual(
      [],
    );
    expect(drivesNeeded([lodge, lunch], "train")).toEqual([]);
    expect(drivesNeeded([lodge, lunch], "shuttle")).toHaveLength(1);
  });

  it("asks for the drive with a journey time locked in, for how far it is", () => {
    expect(
      drivesNeeded([lodge, { ...lunch, travel_minutes: 12 }]),
    ).toHaveLength(1);
  });
});

describe("drivesNeeded for a drive of its own", () => {
  const taxi = plan({
    title: "Taxi to dinner",
    category: "travel",
    start_time: "18:00",
    ...DINNER,
  });

  it("asks for the road only when nobody said when it gets in", () => {
    const { length } = drivesNeeded([lodge]);
    expect(drivesNeeded([lodge, taxi])).toHaveLength(length + 1);
    expect(drivesNeeded([lodge, { ...taxi, end_time: "18:20" }])).toHaveLength(
      length,
    );
    expect(drivesNeeded([lodge, { ...taxi, travel_minutes: 20 }])).toHaveLength(
      length,
    );
  });
});

describe("wayWords", () => {
  const way = { minutes: 35, guess: false, mode: "shuttle" as const };

  it("says how far it is and how long it takes", () => {
    const words = (miles: number, isGuess: boolean) =>
      wayWords({ ...way, far: { miles, guess: isGuess } });
    expect(words(18.6, false)).toBe("19 miles, 35 min by shuttle");
    expect(words(18.6, true)).toBe("about 20 miles, 35 min by shuttle");
    expect(words(0.1, false)).toBe("35 min by shuttle");
  });

  it("says once that both are a guess", () => {
    const walk = { minutes: 23, guess: true, mode: "walk" as const };
    expect(wayWords({ ...walk, far: { miles: 1.1, guess: true } })).toBe(
      "about 1 mile, 23 min on foot",
    );
    expect(wayWords({ ...walk, far: null })).toBe("about 23 min on foot");
  });

  it("says what is known when the rest isn't", () => {
    const far = { miles: 18.6, guess: false };
    expect(wayWords({ ...way, minutes: null, far })).toBe("19 miles");
    expect(wayWords({ ...way, minutes: null, far: null })).toBeNull();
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

describe("leaving home", () => {
  const HOME = { lat: 41.31, lon: -72.92 };
  const drives = new Map([[legKey(pointKey(HOME), pointKey(LODGE)), 250]]);

  it("reaches the trip's first plan from home, however long the drive", () => {
    const timing = planTimings(
      [lodge, lunch],
      drives,
      45,
      new Map(),
      "drive",
      HOME,
    ).get(lodge.id);
    expect(timing).toMatchObject({
      from: "home",
      travelMinutes: 250,
      leaveBy: "10:40",
    });
    expect(drivesNeeded([lodge], "drive", HOME)).toEqual([
      { origin: pointKey(HOME), destination: pointKey(LODGE) },
    ]);
  });

  it("starts only the first plan from home, and nothing without a home", () => {
    const found = origins([lodge, lunch, dinner], HOME);
    expect(found.get(lunch.id)?.id).toBe(lodge.id);
    expect([...found.values()].filter(({ id }) => id === "home")).toHaveLength(
      1,
    );
    expect(origins([lodge, lunch]).has(lodge.id)).toBe(false);
  });

  it("skips waking up, maybes and skipped plans when looking for the first", () => {
    const first = [
      plan({ title: "Wake up", day: "2027-01-01", start_time: "07:00" }),
      plan({
        day: "2027-01-01",
        start_time: "08:00",
        status: "idea",
        ...LUNCH,
      }),
      plan({
        day: "2027-01-01",
        start_time: "09:00",
        status: "skipped",
        ...LUNCH,
      }),
      lodge,
    ];
    expect([...origins(first, HOME).keys()]).toEqual([lodge.id]);
  });

  it("looks past a plan that is the drive itself", () => {
    const up = plan({
      title: "Drive up",
      category: "travel",
      day: "2027-01-01",
      start_time: "10:30",
    });
    expect([...origins([up, lodge], HOME).keys()]).toEqual([lodge.id]);
  });

  it("guesses nothing when the first plan is not on the map", () => {
    const train = plan({
      title: "Train to Stowe",
      category: "travel",
      day: "2027-01-01",
      start_time: "09:00",
    });
    expect(origins([train, lodge], HOME).size).toBe(0);
  });
});

describe("two people at different plans", () => {
  const SLOPE = { lat: 44.53, lon: -72.78 };
  const SPA = { lat: 44.48, lon: -72.71 };
  const people = [
    { id: "sam", name: "Sam" },
    { id: "alex", name: "Alex" },
  ];
  const apart = apartFor(people);
  const ski = plan({
    title: "Ski lesson",
    start_time: "10:00",
    end_time: "12:00",
    goers: ["sam"],
    ...SLOPE,
  });
  const spa = plan({
    title: "Spa",
    start_time: "12:30",
    end_time: "14:00",
    goers: ["alex"],
    ...SPA,
  });
  const late = plan({ title: "Late lunch", start_time: "14:30", ...LUNCH });
  const roads = new Map([
    [key(LODGE, SPA), 10],
    [key(LODGE, SLOPE), 25],
    [key(SLOPE, SPA), 40],
  ]);
  const at = (plans: Activity[], one: Activity) =>
    planTimings(
      plans,
      roads,
      45,
      new Map([
        [ski.id, new Set(["ski-look"])],
        [spa.id, new Set(["robe"])],
      ]),
      "drive",
      null,
      undefined,
      apart,
    ).get(one.id);

  it("leaves for the spa from the stay, not from the other one's slope", () => {
    const day = [lodge, ski, spa, late];
    expect(origins(day).get(spa.id)?.id).toBe(ski.id);
    expect(origins(day, null, apart).get(spa.id)?.id).toBe(lodge.id);
    expect(at(day, spa)?.travelMinutes).toBe(10);
    expect(at(day, spa)?.from).toBe("Field Guide Lodge");
  });

  it("looks up the drive that is needed for it", () => {
    const wanted = drivesNeeded([lodge, ski, spa], "drive", null, apart).map(
      (leg) => legKey(leg.origin, leg.destination),
    );
    expect(wanted).toContain(key(LODGE, SPA));
    expect(wanted).not.toContain(key(SLOPE, SPA));
  });

  it("goes on from whatever came last once they are together again", () => {
    const day = [lodge, ski, spa, late];
    expect(origins(day, null, apart).get(late.id)?.id).toBe(spa.id);
  });

  it("gives each their own time to get ready", () => {
    expect(at([lodge, ski, spa], spa)?.changing).toBe(false);
  });

  it("reads the names a plan starts with", () => {
    const hers = { ...ski, title: "Sam: ski lesson", goers: null };
    const theirs = { ...spa, title: "Alex: spa", goers: null };
    expect(origins([lodge, hers, theirs], null, apart).get(theirs.id)?.id).toBe(
      lodge.id,
    );
  });

  it("has a first plan away from home for each who travels alone", () => {
    const home = { lat: 40.71, lon: -74 };
    const found = origins([ski, spa], home, apart);
    expect(found.get(ski.id)?.id).toBe("home");
    expect(found.get(spa.id)?.id).toBe("home");
    expect(origins([ski, spa], home).get(spa.id)?.id).toBe(ski.id);
  });
});
