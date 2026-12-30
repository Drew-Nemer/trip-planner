import { describe, expect, it } from "vitest";
import type { Activity, PackingItem, Stop } from "@/lib/database.types";
import {
  applied,
  clearPlace,
  clearTonight,
  everythingIn,
  type LeavingState,
  reopenPlace,
  startsGoingHome,
  theRestIn,
  undoing,
} from "./change";
import { cameAlong, checkLeaving, type LeavingDay } from "./check";
import { leavingAt, leavingsOf } from "./leavings";
import { goesLast, placeOf } from "./places";
import { hasSetOff, stepNow, stepsOf } from "./steps";
import { walksOutIn } from "./worn";

const plan = (title: string, rest: Partial<Activity>): Activity =>
  ({
    id: title,
    title,
    category: "activity",
    status: "booked",
    day: "2027-01-01",
    start_time: null,
    end_time: null,
    end_day: null,
    leave_at: null,
    travel_mode: null,
    created_at: "2026-12-28T12:00:00Z",
    ...rest,
  }) as Activity;
const stay = (title: string, day: string, end_day: string, out?: string) =>
  plan(title, {
    category: "lodging",
    day,
    end_day,
    end_time: out ? `${out}:00` : null,
  });
const stop = (place: string, arrive_on: string) =>
  ({ id: place, place, arrive_on, created_at: "2026-12-28" }) as Stop;
const short = (leavings: ReturnType<typeof leavingsOf>) =>
  leavings.map(({ day, kind, from, to }) => [
    day.slice(5),
    kind,
    from,
    to || null,
  ]);

const WEEKEND = { start_date: "2027-01-01", end_date: "2027-01-03" };
const WEEK = { start_date: "2027-03-06", end_date: "2027-03-13" };

describe("the days of leaving", () => {
  it("are leaving home and going home on a weekend at one inn", () => {
    const plans = [
      plan("Train to Vermont", {
        category: "travel",
        start_time: "11:33:00",
        end_time: "19:00:00",
      }),
      stay("Check in at Pine Lodge", "2027-01-01", "2027-01-03", "11:00"),
      plan("Train home", {
        category: "travel",
        day: "2027-01-03",
        start_time: "10:30:00",
      }),
    ];
    const timings = new Map([["Train home", { leaveBy: "09:45" }]]);
    const found = leavingsOf(WEEKEND, plans, [], timings);
    expect(short(found)).toEqual([
      ["01-01", "start", "home", "Pine Lodge"],
      ["01-03", "home", "Pine Lodge", "home"],
    ]);
    expect(found[0].by).toBe("11:33");
    // The train goes before check-out is due, so that is the time to beat.
    expect(found[1]).toMatchObject({ checkOut: "11:00", by: "09:45" });
    expect(found[1].ride?.title).toBe("Train home");
  });

  it("go by the drive home, but not on the day they leave home", () => {
    const home = plan("Drive home", {
      category: "travel",
      day: "2027-01-03",
      goes_to: "home",
      start_time: "09:00:00",
      end_time: "13:00:00",
    });
    const lodge = stay("Pine Lodge", "2027-01-01", "2027-01-03", "11:00");
    expect(leavingsOf(WEEKEND, [lodge, home])[1]).toMatchObject({
      ride: { title: "Drive home" },
      by: "09:00",
    });
    const dayOut = { start_date: "2027-01-03", end_date: "2027-01-03" };
    const rink = plan("Rink", { day: "2027-01-03", start_time: "08:00:00" });
    expect(leavingsOf(dayOut, [rink, home])[0].ride?.title).toBe("Rink");
  });

  it("include each change of place", () => {
    const plans = [
      stay("Harbor Hotel", "2027-03-06", "2027-03-09"),
      stay("Fern Cabin", "2027-03-09", "2027-03-11", "10:00"),
      stay("Old Town Inn", "2027-03-11", "2027-03-13", "11:00"),
    ];
    expect(short(leavingsOf(WEEK, plans))).toEqual([
      ["03-06", "start", "home", "Harbor Hotel"],
      ["03-09", "move", "Harbor Hotel", "Fern Cabin"],
      ["03-11", "move", "Fern Cabin", "Old Town Inn"],
      ["03-13", "home", "Old Town Inn", "home"],
    ]);
  });

  it("come from the stops when no stay is planned yet", () => {
    const stops = [
      stop("Seattle", "2027-03-06"),
      stop("Portland", "2027-03-10"),
    ];
    expect(short(leavingsOf(WEEK, [], stops))).toEqual([
      ["03-06", "start", "home", "Seattle"],
      ["03-10", "move", "Seattle", "Portland"],
      ["03-13", "home", "Portland", "home"],
    ]);
  });

  it("are there on a trip with nothing in it, and one day away has one", () => {
    expect(short(leavingsOf(WEEKEND, []))).toEqual([
      ["01-01", "start", "home", null],
      ["01-03", "home", null, "home"],
    ]);
    const day = { start_date: "2027-01-01", end_date: "2027-01-01" };
    expect(short(leavingsOf(day, []))).toEqual([
      ["01-01", "start", "home", null],
    ]);
  });

  it("leave out ideas, and two rooms left together are one leaving", () => {
    const plans = [
      stay("Room 1", "2027-01-01", "2027-01-03"),
      stay("Room 2", "2027-01-01", "2027-01-03"),
      { ...stay("Maybe the Ritz", "2027-01-01", "2027-01-02"), status: "idea" },
    ] as Activity[];
    expect(short(leavingsOf(WEEKEND, plans))).toEqual([
      ["01-01", "start", "home", "Room 1 and Room 2"],
      ["01-03", "home", "Room 1 and Room 2", "home"],
    ]);
  });

  it("go home early when the journey home is before the last day", () => {
    const plans = [
      stay("Pine Lodge", "2027-01-01", "2027-01-02"),
      plan("Drive home", { category: "travel", day: "2027-01-02" }),
    ];
    expect(short(leavingsOf(WEEKEND, plans)).at(-1)).toEqual([
      "01-02",
      "home",
      "Pine Lodge",
      "home",
    ]);
  });
});

describe("when a leaving shows", () => {
  const leavings = leavingsOf(WEEKEND, [
    stay("Pine Lodge", "2027-01-01", "2027-01-03", "11:00"),
  ]);
  const at = (now: string) => {
    const found = leavingAt(leavings, now);
    return found && [found.leaving.kind, found.when];
  };
  it("is from the evening before until an hour after they should be out", () => {
    expect(at("2026-12-31T17:59")).toBeNull();
    expect(at("2026-12-31T18:00")).toEqual(["start", "evening"]);
    expect(at("2027-01-02T12:00")).toBeNull();
    expect(at("2027-01-02T22:15")).toEqual(["home", "evening"]);
    expect(at("2027-01-03T04:30")).toEqual(["home", "day"]);
    expect(at("2027-01-03T12:00")).toEqual(["home", "day"]);
    expect(at("2027-01-03T12:01")).toBeNull();
  });
});

const thing = (name: string, rest: Partial<PackingItem> = {}): PackingItem =>
  ({
    id: name,
    name,
    category: "other",
    person_id: null,
    packed: true,
    home: null,
    home_only: false,
    details: {},
    created_at: "2026-12-28T12:00:00Z",
    ...rest,
  }) as PackingItem;

describe("where a thing is likely to be", () => {
  it("goes by what it is", () => {
    const places = [
      ["Phone charger", "electronics", "plug"],
      ["Toothbrush", "toiletries", "bathroom"],
      ["Bikini", "clothing", "bathroom"],
      ["Towel", "other", "bathroom"],
      ["Pajamas", "clothing", "bed"],
      ["Book", "other", "bed"],
      ["Reading glasses", "accessories", "bed"],
      ["Sunglasses", "accessories", "closet"],
      ["Camel coat", "clothing", "closet"],
      ["Passport", "documents", "safe"],
      ["Gold hoops", "accessories", "safe"],
      ["Insulin", "health", "fridge"],
      ["Snacks", "other", "fridge"],
    ] as const;
    for (const [name, category, place] of places) {
      expect([name, placeOf({ name, category, details: {} })]).toEqual([
        name,
        place,
      ]);
    }
  });

  it("knows what is still in use that morning", () => {
    const last = (name: string, details = {}) =>
      goesLast(thing(name, { details }));
    for (const name of [
      "Toothbrush",
      "Phone charger",
      "Medication",
      "Glasses",
      "Pajamas",
      "Wallet",
      "Deodorant",
      "Contact lenses",
    ]) {
      expect([name, last(name)]).toEqual([name, true]);
    }
    for (const name of ["Sweater", "Sunglasses", "Sunscreen", "Ski gloves"]) {
      expect([name, last(name)]).toEqual([name, false]);
    }
    expect(last("Sweater", { last: true })).toBe(true);
    const found = thing("Retainer", { details: { spot: "bathroom" } });
    expect(placeOf(found)).toBe("bathroom");
  });
});

const ITEMS = [
  thing("Phone charger", { category: "electronics" }),
  thing("Toothbrush", { category: "toiletries" }),
  thing("Black dress", { category: "clothing" }),
  thing("Camel coat", { category: "clothing" }),
  thing("Hair dye", { category: "beauty", packed: false }),
  thing("Mug", { home_only: true, details: { for: "Mom" } }),
];
const TODAY = "2027-01-02";
const WORN = new Set(["Camel coat"]);

/** Runs taps the way the screen does, from what is saved. */
function room(kind: LeavingDay["kind"], items = ITEMS) {
  const leaving = { day: TODAY, kind };
  let state: LeavingState = { items, ticks: [], packingHome: false };
  const check = () =>
    checkLeaving({
      ...state,
      leaving,
      tripStart: "2027-01-01",
      worn: WORN,
    });
  type Change = ReturnType<typeof clearPlace>;
  return {
    check,
    state: () => state,
    tap(make: (now: ReturnType<typeof check>, day: LeavingDay) => Change) {
      const before = state;
      const change = startsGoingHome(make(check(), leaving), leaving, state);
      state = applied(state, leaving, change);
      return () => {
        state = applied(state, leaving, undoing(before, leaving, change));
      };
    },
  };
}
const lit = ({ places }: ReturnType<typeof checkLeaving>) =>
  places.filter(({ clear }) => !clear).map(({ place }) => place);
const names = (things: { item: PackingItem }[]) =>
  things.map(({ item }) => item.name);

describe("what came along", () => {
  it("counts what was added after they packed on the day they left", () => {
    const added = (name: string, created_at: string) =>
      thing(name, { packed: false, created_at });
    const came = cameAlong(
      [
        thing("Coat", { packed_at: "2027-01-01T13:00:00Z" }),
        // Found and ticked at a checkout, which says nothing about packing.
        thing("Scarf", { packed_at: "2027-01-03T14:00:00Z" }),
        added("Never packed", "2026-12-28T12:00:00Z"),
        added("Forgotten at the door", "2027-01-01T12:00:00Z"),
        added("Bought that afternoon", "2027-01-01T20:00:00Z"),
        added("Bought that evening", "2027-01-02T01:00:00Z"),
      ],
      "2027-01-01",
    );
    expect(came.map(({ name }) => name)).toEqual([
      "Coat",
      "Scarf",
      "Bought that afternoon",
      "Bought that evening",
    ]);
  });
});

describe("a move in the middle of a trip", () => {
  it("asks for what came, by place, and never for what is worn", () => {
    const check = room("move").check();
    expect(check.places).toHaveLength(6);
    expect(names(check.places.flatMap(({ things }) => things))).toEqual([
      "Phone charger",
      "Toothbrush",
      "Black dress",
    ]);
    expect(names(check.wearing)).toEqual(["Camel coat"]);
    expect(names(check.fromTrip)).toEqual(["Mug"]);
    expect(names(check.tonight)).toEqual(["Black dress", "Mug"]);
    expect(names(check.morning)).toEqual(["Phone charger", "Toothbrush"]);
  });

  it("clears a place with one tap, and Undo brings it back", () => {
    const hotel = room("move");
    const start = hotel.state();
    const undo = hotel.tap((check, day) => clearPlace(check, "plug", day));
    expect(hotel.check().places[0]).toMatchObject({
      place: "plug",
      clear: true,
    });
    expect(hotel.check().done).toBe(false);
    undo();
    expect(hotel.state()).toEqual(start);
  });

  it("lights a dark place again, with its things back in it", () => {
    const hotel = room("move");
    const start = hotel.state();
    hotel.tap(() => ({ answers: [{ id: "Black dress", as: "left" }] }));
    hotel.tap((check, day) => clearPlace(check, "closet", day));
    hotel.tap((check, day) => clearPlace(check, "bathroom", day));
    hotel.tap((check, day) => reopenPlace(check, "bathroom", day));
    expect(lit(hotel.check())).toEqual([
      "plug",
      "bathroom",
      "bed",
      "safe",
      "fridge",
    ]);
    expect(names(hotel.check().morning)).toContain("Toothbrush");
    hotel.tap((check, day) => reopenPlace(check, "closet", day));
    expect(hotel.state().ticks).toEqual(start.ticks);
    expect(hotel.state().items[2].home).toBe("left");
  });

  it("leaves the ticks for the way there and back alone", () => {
    const hotel = room("move");
    hotel.tap(everythingIn);
    expect(hotel.check().done).toBe(true);
    expect(hotel.state().items).toEqual(ITEMS);
    expect(hotel.state().packingHome).toBe(false);
  });

  it("opens again when something is added or taken out", () => {
    const hotel = room("move");
    hotel.tap(everythingIn);
    hotel.tap(() => ({ answers: [{ id: "Toothbrush", as: "out" }] }));
    const bathroom = hotel.check().places[1];
    expect(bathroom).toMatchObject({ place: "bathroom", clear: false });
    expect(hotel.check().done).toBe(false);
  });

  it("does not look for what was used up, now or later", () => {
    const hotel = room("move");
    const undo = hotel.tap(() => ({
      answers: [{ id: "Toothbrush", as: "used_up" }],
    }));
    expect(hotel.state().items[1].home).toBe("used_up");
    expect(hotel.check().places[1].things[0].answer).toBe("used_up");
    expect(names(hotel.check().morning)).toEqual(["Phone charger"]);
    undo();
    expect(hotel.state().items).toEqual(ITEMS);
  });
});

describe("the evening before", () => {
  it("packs what can go in, and leaves the rest and two places lit", () => {
    const hotel = room("home");
    const start = hotel.state();
    const undo = hotel.tap(theRestIn);
    expect(names(hotel.check().morning)).toEqual([
      "Phone charger",
      "Toothbrush",
    ]);
    expect(hotel.check().tonight).toEqual([]);
    expect(lit(hotel.check())).toEqual(["plug", "bathroom", "fridge"]);
    // Nobody is dressed for tomorrow yet.
    expect(hotel.state().items[3].home).toBeNull();
    undo();
    expect(hotel.state()).toEqual(start);
  });

  it("keeps a toothbrush out of the first tap on its room", () => {
    const hotel = room("move", [
      ...ITEMS,
      thing("Shampoo", { category: "toiletries" }),
    ]);
    const tap = () =>
      hotel.tap((check, day) => clearTonight(check, "bathroom", day));
    const answers = () =>
      hotel
        .check()
        .places[1].things.map(({ item, answer }) => [item.name, answer]);
    tap();
    expect(answers()).toEqual([
      ["Toothbrush", "out"],
      ["Shampoo", "in"],
    ]);
    expect(lit(hotel.check())).toContain("bathroom");
    tap();
    expect(lit(hotel.check())).not.toContain("bathroom");
  });
});

describe("going home", () => {
  it("uses the ticks Packing has, and starts its list for home", () => {
    const hotel = room("home");
    const undo = hotel.tap(everythingIn);
    const { items, packingHome } = hotel.state();
    expect(packingHome).toBe(true);
    expect(items.map(({ home }) => home)).toEqual([
      "packed",
      "packed",
      "packed",
      "worn",
      // It never got a tick on the way there, so nobody looks for it.
      null,
      "packed",
    ]);
    expect(items.every((item, at) => item.packed === ITEMS[at].packed)).toBe(
      true,
    );
    undo();
    expect(hotel.state().items).toEqual(ITEMS);
    expect(hotel.state().packingHome).toBe(false);
    expect(hotel.check().done).toBe(false);
  });

  it("counts what is worn as coming along once the last place is clear", () => {
    const hotel = room("home", ITEMS.slice(0, 4));
    for (const place of [
      "plug",
      "bathroom",
      "bed",
      "closet",
      "safe",
    ] as const) {
      hotel.tap((check, day) => clearPlace(check, place, day));
    }
    expect(hotel.state().items[3].home).toBeNull();
    hotel.tap((check, day) => clearPlace(check, "fridge", day));
    expect(hotel.state().items[3].home).toBe("worn");
    expect(hotel.check().done).toBe(true);
  });

  it("looks for everything when nobody used the ticks", () => {
    const hotel = room(
      "home",
      ITEMS.slice(0, 5).map((item) => ({ ...item, packed: false })),
    );
    expect(names(hotel.check().tonight)).toContain("Hair dye");
  });
});

describe("leaving home", () => {
  it("is dark where nothing is listed, and has no souvenirs", () => {
    const home = room(
      "start",
      ITEMS.map((item) => ({ ...item, packed: item.home_only })),
    );
    expect(lit(home.check())).toEqual(["plug", "bathroom", "closet"]);
    expect(home.check().fromTrip).toEqual([]);
    home.tap(everythingIn);
    expect(home.check().done).toBe(true);
    // What is worn came along too.
    expect(home.state().items.every((item) => item.packed)).toBe(true);
    expect(home.state().ticks).toEqual([]);
  });

  it("lets something stay at home, and takes that back", () => {
    const home = room(
      "start",
      ITEMS.map((item) => ({ ...item, packed: false })),
    );
    const start = home.state();
    const undo = home.tap(() => ({
      answers: [{ id: "Black dress", as: "left" }],
    }));
    expect(lit(home.check())).toEqual(["plug", "bathroom"]);
    expect(home.state().items[2]).toMatchObject({
      packed: false,
      home: "left",
    });
    undo();
    expect(home.state()).toEqual(start);
  });

  it("is not done with an empty list", () => {
    expect(room("start", []).check().done).toBe(false);
  });
});

describe("the look someone leaves in", () => {
  const ride = {
    id: "Train",
    title: "Train",
    startTime: "10:30",
    leaveBy: null,
  };
  const leaving = { day: TODAY, ride, by: "10:30" };
  const look = (id: string, rest: object) => ({
    id,
    person_id: "maya",
    day: null,
    time_of_day: null,
    plans: [],
    ...rest,
  });
  const at = (title: string, start_time: string | null) =>
    plan(title, { day: TODAY, start_time });
  const worn = (...looks: ReturnType<typeof look>[]) =>
    walksOutIn(looks as Parameters<typeof walksOutIn>[0], leaving).map(
      ({ id }) => id,
    );
  it("is the one for the journey, or the first of the day", () => {
    const train = look("Cozy", { plans: [at("Train", "10:30:00")] });
    const brunch = look("Brunch", { plans: [at("Brunch", "09:00:00")] });
    const dinner = look("Dinner", { plans: [at("Dinner", "19:00:00")] });
    expect(worn(dinner, brunch, train)).toEqual(["Cozy"]);
    expect(worn(dinner, brunch)).toEqual(["Brunch"]);
    // Dinner is at the next place, so the dress goes in the bag.
    expect(worn(dinner)).toEqual([]);
  });
  it("goes by the part of the day when there is no plan, for each person", () => {
    const own = { day: TODAY };
    expect(worn(look("Evening", { ...own, time_of_day: "evening" }))).toEqual(
      [],
    );
    expect(
      worn(
        look("Day", { ...own, time_of_day: "daytime" }),
        look("Morning", { ...own, time_of_day: "morning" }),
        look("Sam", { ...own, person_id: "sam" }),
        look("Other day", { day: "2027-01-03" }),
      ),
    ).toEqual(["Morning", "Sam"]);
  });
});

describe("a journey", () => {
  const flight = plan("Flight to Seattle", {
    category: "travel",
    start_time: "09:00:00",
    end_time: "11:30:00",
  });
  const said = (step: string) => [
    { leave_on: "2027-01-01", plan_id: flight.id, step },
  ];
  it("has the points its kind has", () => {
    expect(stepsOf(flight)).toEqual(["airport", "security", "board", "here"]);
    expect(stepsOf(plan("Train to Vermont", {}))).toEqual(["board", "here"]);
    expect(stepsOf(plan("Drive up", {}))).toEqual(["here"]);
  });
  it("moves on when someone says so, or by the clock", () => {
    const at = (time: string, step?: string) =>
      stepNow(flight, step ? said(step) : [], `2027-01-01T${time}`);
    expect(at("07:00")).toEqual({ reached: null, next: "airport" });
    expect(at("07:30", "airport").next).toBe("security");
    // Saying "through security" says the airport too.
    expect(at("08:00", "security").next).toBe("board");
    expect(at("09:05")).toEqual({ reached: "board", next: "here" });
    expect(at("09:05", "airport").next).toBe("here");
    expect(at("11:30")).toEqual({ reached: "here", next: null });
  });
  it("asks nothing until it is time to be out", () => {
    const leaving = {
      day: "2027-01-01",
      by: "06:30",
      checkOut: null,
      ride: { id: flight.id, title: "", startTime: "09:05", leaveBy: "06:30" },
    };
    const at = (stamp: string, step?: string) =>
      hasSetOff(leaving, flight, step ? said(step) : [], stamp);
    expect(at("2027-01-01T06:10")).toBe(false);
    expect(at("2027-01-01T06:30")).toBe(true);
    // Early, and already there.
    expect(at("2027-01-01T06:10", "airport")).toBe(true);
    expect(at("2027-01-02T08:00")).toBe(false);
    // Only the departure is known, so nobody knows when to be out.
    const ride = { ...leaving.ride, leaveBy: null };
    const unknown = { ...leaving, by: "09:05", ride };
    const early = "2027-01-01T06:10";
    expect(hasSetOff(unknown, flight, [], early)).toBe(true);
    // A drive does say when it sets off.
    expect(hasSetOff(unknown, plan("Drive up", {}), [], early)).toBe(false);
  });
});
