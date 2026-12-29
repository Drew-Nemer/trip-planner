import { describe, expect, it } from "vitest";
import {
  comesApart,
  gather,
  numbersOf,
  type Pin,
  placesOf,
  type Shape,
  withWords,
} from "./pins";
import {
  DAY,
  daysFrom,
  GARDEN,
  HOTEL,
  hotel,
  ISLAND,
  MARKET,
  NEXT,
  plan,
} from "./sample";
import { joinDays } from "./track";
import { datesOf, numbersIn, plateSize, wordsOf } from "./words";

const lunch = plan("lunch", {
  category: "food",
  start_time: "12:00:00",
  ...MARKET,
});
const dinner = plan("dinner", {
  category: "food",
  start_time: "19:00:00",
  ...MARKET,
});
const garden = plan("garden", { start_time: "16:30:00", ...GARDEN });
const idea = plan("crab", { status: "idea", ...ISLAND });
const [first] = daysFrom([lunch, hotel, garden, dinner, idea]);
const places = placesOf(first.halts, first.maybes);
const numbers = numbersOf(first.halts);
const words = (pin: Pin, isTrip = false) =>
  wordsOf(pin, { numbers, isTrip, townOn: () => "Seattle, WA" });
const keys = (pins: Pin[]) => pins.map(({ key }) => key);

const ROOM = { across: 50, down: 50 };

describe("the places of a day", () => {
  it("stand on the map once, however often they are there", () => {
    expect(keys(places)).toEqual(["lunch", "hotel", "garden", "crab"]);
    expect(places[0].halts).toHaveLength(2);
  });

  it("know the hotel, and what is only an idea", () => {
    expect(places.map(({ isBase }) => isBase)).toEqual([
      false,
      true,
      false,
      false,
    ]);
    expect(places.at(-1)?.isMaybe).toBe(true);
  });

  it("are numbered in the order of the day, without the hotel", () => {
    expect([...numbers]).toEqual([
      ["lunch", 1],
      ["garden", 2],
      ["dinner", 3],
    ]);
  });
});

describe("gather", () => {
  it("keeps apart what has the room", () => {
    expect(gather(places, 16, ROOM)).toHaveLength(4);
  });

  it("puts together what would stand on top of each other", () => {
    const pins = gather(places, 10, ROOM);
    expect(pins).toHaveLength(2);
    // The hotel keeps its own spot.
    expect(pins[0].spot).toEqual(places[1].spot);
    expect(comesApart(pins[0])).toBe(true);
    expect(comesApart(places[0])).toBe(false);
  });
});

describe("what a pin says", () => {
  it("is its number, its time and its name", () => {
    expect(words(places[2])).toEqual({
      number: "2",
      when: "4:30 PM",
      name: "garden",
    });
  });

  it("is both plans at one place", () => {
    expect(words(places[0])).toEqual({
      number: "1, 3",
      when: "12 PM",
      name: "lunch + 1",
    });
  });

  it("is only the name of the hotel, and a question for an idea", () => {
    expect(words(places[1])).toEqual({
      number: null,
      when: null,
      name: "Pine Inn",
    });
    expect(words(places[3]).name).toBe("crab?");
  });

  it("is the town and its days on the whole trip", () => {
    const later = ["a", "b"].map((id) =>
      plan(id, { day: NEXT, start_time: "09:00:00", ...GARDEN }),
    );
    const pinOf = (...plans: Parameters<typeof daysFrom>[0]) =>
      gather(placesOf(joinDays(daysFrom(plans)).halts), 10, ROOM)[0];
    expect(words(pinOf(lunch, hotel), true).name).toBe("Pine Inn + 1");
    expect(words(pinOf(lunch, hotel, ...later), true)).toEqual({
      number: null,
      when: "Jun 12 to 13",
      name: "Seattle",
    });
  });

  it("counts several in a row from the first to the last", () => {
    expect(numbersIn([2])).toBe("2");
    expect(numbersIn([2, 3])).toBe("2, 3");
    expect(numbersIn([1, 3, 4, 5, 8])).toBe("1, 3 to 5, 8");
  });

  it("takes a second line for a long name", () => {
    const [short, long] = ["Lunch", "Dinner at the old lighthouse"].map(
      (name) => plateSize({ number: "2", when: "7 PM", name }, 110),
    );
    expect(short.low).toBeLessThan(long.low);
    expect(long.wide).toBeLessThanOrEqual(110 + 41);
  });

  it("names the month again when it is another", () => {
    expect(datesOf([DAY])).toBe("Jun 12");
    expect(datesOf(["2027-06-30", "2027-07-02"])).toBe("Jun 30 to Jul 2");
  });
});

describe("withWords", () => {
  const shape: Shape = { tall: 60, wide: 60, plate: 110, small: 26, low: 40 };
  const near = gather(places, 15, ROOM);
  const shapes = near.map(() => shape);

  it("has room for every name from close by", () => {
    expect(withWords(near, shapes, 18, null).size).toBe(near.length);
  });

  it("names the one they are at first, then the hotel", () => {
    const far = withWords(near, shapes, 13, "garden");
    expect(far.has("garden")).toBe(true);
    expect(far.size).toBeLessThan(near.length);
  });

  it("never covers another picture", () => {
    const [a, b] = [HOTEL, { ...HOTEL, lat: HOTEL.lat - 0.0008 }].map(
      (point, index) => plan(`p${index}`, { start_time: "12:00:00", ...point }),
    );
    const pins = placesOf(daysFrom([a, b])[0].halts);
    const shown = withWords(pins, [shape, shape], 15, null);
    expect(shown.has("p0")).toBe(false);
  });
});
