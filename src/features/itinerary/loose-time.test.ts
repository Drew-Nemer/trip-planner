import { describe, expect, it } from "vitest";
import {
  endAlone,
  looseEnd,
  partOfDay,
  readByAMeal,
  readLooseTime,
} from "./loose-time";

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

describe("partOfDay", () => {
  it("says a word for where a plan with no time stands", () => {
    expect(partOfDay({ start_time: null, place_at: 900 })).toBe("Afternoon");
    expect(partOfDay({ start_time: null, place_at: null })).toBeNull();
    expect(partOfDay({ start_time: "09:00", place_at: 900 })).toBeNull();
  });

  it("names a meal only where the meal was picked", () => {
    const said = (place_at: number) =>
      partOfDay({ start_time: null, place_at });
    expect([750, 1110].map(said)).toEqual(["Lunch", "Dinner"]);
    expect([745, 755, 1139, 60].map(said)).toEqual([
      "Morning",
      "Afternoon",
      "Evening",
      "Evening",
    ]);
  });
});

describe("when a plan with no time is over", () => {
  const loose = (place_at: number | null, end_time: string | null = null) => ({
    start_time: null,
    end_time,
    place_at,
  });

  it("is when its part of the day is", () => {
    expect(looseEnd(loose(540))).toBe(11 * 60 + 30);
    expect(looseEnd(loose(null))).toBeNull();
    expect(endAlone(loose(540))).toBeNull();
  });

  it("is when it gets in, for a coach that only says that", () => {
    expect(looseEnd(loose(420, "14:40:00"))).toBe(14 * 60 + 40);
    // It stands in its day where it gets in, when nothing else is known.
    expect(looseEnd(loose(880, "14:40:00"))).toBe(14 * 60 + 40);
    expect(looseEnd(loose(1230, "00:30:00"))).toBe(24 * 60);
    expect(endAlone({ ...loose(540, "14:40"), start_time: "08:00" })).toBe(
      null,
    );
  });
});

describe("readByAMeal", () => {
  it("reads a place beside a meal", () => {
    expect(readByAMeal("Skating after lunch")).toMatchObject({
      title: "Skating",
      side: "after",
      otherwise: 14 * 60,
    });
    expect(readByAMeal("Walk before breakfast")?.otherwise).toBe(8 * 60 + 30);
    expect("Lunch at the deli").toMatch(
      readByAMeal("Skating after lunch")?.meal ?? "",
    );
  });

  it("leaves other lines alone", () => {
    expect(readByAMeal("Lunch at the deli")).toBeNull();
    expect(readByAMeal("after dinner")).toBeNull();
  });
});
