import { describe, expect, it } from "vitest";
import {
  inDayOrder,
  type LooseTime,
  looseTimeAt,
  placeOf,
  readLooseTime,
} from "./loose-time";

function plan(
  id: string,
  start_time: string | null,
  loose_time: LooseTime | null = null,
) {
  return { id, start_time, loose_time };
}

const order = (...plans: ReturnType<typeof plan>[]) =>
  inDayOrder(plans).map(({ id }) => id);

describe("inDayOrder", () => {
  it("puts a loose plan among the timed ones", () => {
    expect(
      order(
        plan("museum", null, "afternoon"),
        plan("dinner", "19:00"),
        plan("ski", "09:30"),
        plan("walk", null, "morning"),
        plan("late lunch", "13:30:00"),
      ),
    ).toEqual(["walk", "ski", "late lunch", "museum", "dinner"]);
  });

  it("keeps the clock first when both are at the same place", () => {
    expect(
      order(plan("loose", null, "morning"), plan("nine", "09:00")),
    ).toEqual(["nine", "loose"]);
  });

  it("leaves plans with no time at the end, in the order they came", () => {
    expect(
      order(
        plan("b", null),
        plan("a", null),
        plan("show", null, "evening"),
        plan("c", null),
      ),
    ).toEqual(["show", "b", "a", "c"]);
  });

  it("goes by the hour once a plan has one", () => {
    expect(placeOf(plan("moved", "08:00", "evening"))).toBe(8 * 60);
    expect(placeOf(plan("none", null))).toBeNull();
  });
});

describe("looseTimeAt", () => {
  it("names the part of the day a clock time falls in", () => {
    expect(
      ["08:00", "11:30", "13:59", "14:00", "17:30", "20:00", "01:15"].map(
        looseTimeAt,
      ),
    ).toEqual([
      "morning",
      "lunch",
      "lunch",
      "afternoon",
      "dinner",
      "evening",
      "evening",
    ]);
  });
});

describe("readLooseTime", () => {
  it.each([
    ["Museum in the afternoon", "Museum", "afternoon"],
    ["Ice skating this evening", "Ice skating", "evening"],
    ["Walk in the early morning", "Walk", "morning"],
    ["Stargazing at night", "Stargazing", "evening"],
    ["Bookshop, afternoon", "Bookshop", "afternoon"],
    ["Bookshop (morning)", "Bookshop", "morning"],
    ["Farm shop around lunchtime", "Farm shop", "lunch"],
  ] as const)("takes the time out of %s", (line, title, part) => {
    expect(readLooseTime(line)).toEqual({ title, part });
  });

  it("knows when a meal is and leaves its name alone", () => {
    expect(readLooseTime("Lunch at the deli")).toEqual({
      title: "Lunch at the deli",
      part: "lunch",
    });
    expect(readLooseTime("Pancake breakfast").part).toBe("morning");
    expect(readLooseTime("Dinner with Sam").part).toBe("dinner");
  });

  it("does not take a name for a time", () => {
    for (const name of [
      "Night market",
      "Afternoon tea",
      "Morning Glory Pool",
    ]) {
      expect(readLooseTime(name)).toEqual({ title: name, part: null });
    }
    expect(readLooseTime("evening")).toEqual({ title: "evening", part: null });
    expect(readLooseTime("Sleigh ride")).toEqual({
      title: "Sleigh ride",
      part: null,
    });
  });
});
