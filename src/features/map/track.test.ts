import { describe, expect, it } from "vitest";
import {
  daysFrom,
  FERRY,
  GARDEN,
  HOTEL,
  hotel,
  ISLAND,
  MARKET,
  NEXT,
  names,
  plan,
} from "./sample";
import { joinDays, roadsMissing } from "./track";

const breakfast = plan("breakfast", {
  category: "food",
  day: NEXT,
  start_time: "08:00:00",
  end_time: "09:00:00",
  ...MARKET,
});
const garden = plan("garden", {
  day: NEXT,
  start_time: "10:00:00",
  end_time: "11:00:00",
  ...GARDEN,
});
const dinner = plan("dinner", {
  category: "food",
  start_time: "19:00:00",
  end_time: "21:00:00",
  ...MARKET,
});

describe("a day on the map", () => {
  it("leads from where they woke up to each plan", () => {
    const [, second] = daysFrom([hotel, breakfast, garden]);
    expect(names(second.halts)).toEqual([
      `start-${NEXT}`,
      "breakfast",
      "garden",
      "out-hotel",
    ]);
    expect(second.halts[0].point).toEqual(HOTEL);
    expect(second.ways[0]).toEqual([
      { from: HOTEL, to: MARKET, mode: "drive" },
    ]);
    expect(second.ways[1][0].from).toEqual(MARKET);
  });

  it("checks out before driving off", () => {
    const drive = plan("drive", {
      category: "travel",
      travel_mode: "drive",
      day: NEXT,
      start_time: "09:00:00",
      end_time: "12:00:00",
      ...FERRY,
    });
    const [, second] = daysFrom([hotel, drive, garden]);
    expect(names(second.halts).slice(0, 3)).toEqual([
      `start-${NEXT}`,
      "out-hotel",
      "drive",
    ]);
    const [, tour] = daysFrom([
      hotel,
      { ...garden, start_time: "10:30:00", end_time: "13:00:00" },
    ]);
    expect(names(tour.halts)[1]).toBe("out-hotel");
    // Its hour is only the last one it can be.
    expect(second.halts[1].from).toBeNull();
    expect(second.ways[1]).toHaveLength(1);
    const home = {
      ...drive,
      title: "Drive home",
      goes_to: "home" as const,
      end_time: "10:30:00",
    };
    const [, leaving] = daysFrom([hotel, home]);
    expect(names(leaving.halts)[1]).toBe("out-hotel");
  });

  it("ends where they sleep", () => {
    const [first] = daysFrom([hotel, dinner]);
    expect(first.halts.at(-1)?.base?.name).toBe("Pine Inn");
    expect(first.ways.at(-1)).toEqual([
      { from: MARKET, to: HOTEL, mode: "drive" },
    ]);
  });

  it("starts and ends the trip at home", () => {
    const home = { home: "1 Main St", point: { lat: 45.5, lon: -122.6 } };
    const [first, last] = daysFrom([hotel, dinner], { home });
    expect(first.halts[0].base?.kind).toBe("home");
    expect(last.halts.at(-1)?.base?.kind).toBe("home");
  });

  it("goes back to the hotel in a long gap", () => {
    const evening = plan("show", {
      day: NEXT,
      start_time: "20:00:00",
      ...GARDEN,
    });
    const late = { ...hotel, end_day: "2027-06-14" };
    const [, second] = daysFrom([late, breakfast, evening]);
    expect(second.ways[1].map(({ to }) => to)).toEqual([HOTEL, GARDEN]);
  });

  it("keeps to the train until the next place that is known", () => {
    const ferry = plan("Ferry to the island", {
      category: "travel",
      travel_mode: "ferry",
      day: NEXT,
      start_time: "09:30:00",
      ...FERRY,
    });
    const walk = plan("walk", { day: NEXT, start_time: "11:00:00", ...ISLAND });
    const [, second] = daysFrom([hotel, ferry, walk]);
    const [, toDock, across] = second.ways;
    expect(toDock[0].mode).toBe("drive");
    expect(across).toEqual([{ from: FERRY, to: ISLAND, mode: "ferry" }]);
  });

  it("leaves ideas off the way, and skipped plans out", () => {
    const idea = plan("idea", { status: "idea", ...GARDEN });
    const off = plan("off", { status: "skipped", ...GARDEN });
    const [first] = daysFrom([hotel, idea, off, dinner]);
    expect(names(first.maybes)).toEqual(["idea"]);
    expect(names(first.halts)).not.toContain("off");
  });
});

describe("plans without a place", () => {
  it("are listed, and passed on the way", () => {
    const crab = plan("Crab shack", {
      category: "food",
      day: NEXT,
      start_time: "09:30:00",
    });
    const [, second] = daysFrom([hotel, breakfast, crab, garden]);
    expect(second.missing.map(({ id }) => id)).toEqual(["Crab shack"]);
    expect(second.ways[1]).toEqual([]);
    expect(second.ways[2]).toEqual([
      { from: MARKET, to: GARDEN, mode: "drive" },
    ]);
  });

  it("don't count a drive, which is all way", () => {
    const drive = plan("Drive to the coast", {
      category: "travel",
      travel_mode: "drive",
      start_time: "09:00:00",
    });
    const [first] = daysFrom([drive, dinner], { tripMode: "walk" });
    expect(first.missing).toEqual([]);
  });
});

describe("the whole trip", () => {
  it("is one way through every plan, with the nights only passed", () => {
    const { halts, ways } = joinDays(daysFrom([hotel, dinner, breakfast]));
    expect(names(halts)).toEqual(["hotel", "dinner", "breakfast", "out-hotel"]);
    expect(ways).toHaveLength(3);
    // From dinner to bed, and from there to breakfast.
    expect(ways[1].map(({ to }) => to)).toEqual([HOTEL, MARKET]);
  });

  it("keeps home at either end", () => {
    const home = { home: "1 Main St", point: { lat: 45.5, lon: -122.6 } };
    const { halts } = joinDays(daysFrom([hotel, dinner], { home }));
    expect(halts[0].base?.kind).toBe("home");
    expect(halts.at(-1)?.base?.kind).toBe("home");
  });
});

describe("roads to look up", () => {
  it("are asked for once, whichever way they go", () => {
    const days = daysFrom([hotel, dinner, breakfast]);
    expect(roadsMissing(days, () => false)).toHaveLength(1);
    expect(roadsMissing(days, () => true)).toEqual([]);
  });

  it("leave out what goes on foot", () => {
    const days = daysFrom([hotel, dinner], { tripMode: "walk" });
    expect(roadsMissing(days, () => false)).toEqual([]);
  });
});
