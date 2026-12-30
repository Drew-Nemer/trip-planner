import { describe, expect, it } from "vitest";
import { looseEnd, partOfDay, readByAMeal, readLooseTime } from "./loose-time";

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

describe("looseEnd", () => {
  const morning = { start_time: null, place_at: 540 };

  it("is over with its part of the day", () => {
    expect(looseEnd(morning)).toBeGreaterThan(540);
    expect(looseEnd({ ...morning, start_time: "09:00" })).toBeNull();
    expect(looseEnd({ ...morning, place_at: null })).toBeNull();
  });

  it("is over when a coach gets in, if that is all they know of it", () => {
    const coach = {
      ...morning,
      category: "travel" as const,
      end_time: "14:40:00",
    };
    expect(looseEnd(coach)).toBe(880);
    expect(looseEnd({ ...coach, place_at: null })).toBe(880);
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
