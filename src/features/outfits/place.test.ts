import { describe, expect, it } from "vitest";
import { partOf, placeAtEnd, placeBetween, placeInDay } from "./place";

const bare = { day_place: null, time_of_day: null };

describe("an outfit's place in its day", () => {
  it("goes by its plan's time first, and moves with it", () => {
    const outfit = { day_place: 600, time_of_day: null };
    expect(placeInDay(outfit, { start_time: "19:30:00" })).toBe(1170);
    expect(placeInDay(outfit, { start_time: null })).toBe(600);
  });

  it("goes by where a plan without a time was put in its day", () => {
    const outfit = { day_place: 600, time_of_day: null };
    expect(placeInDay(outfit, { start_time: null, place_at: 1080 })).toBe(1080);
    expect(placeInDay(bare, { start_time: null, place_at: 0 })).toBe(0);
  });

  it("uses the words it was given before places existed", () => {
    const evening = placeInDay({ ...bare, time_of_day: "evening" });
    expect(partOf(evening)).toBe("evening");
    expect(partOf(placeInDay({ ...bare, time_of_day: "travel" }))).toBe(
      "morning",
    );
  });

  it("stands in the middle of the day with nothing to go by", () => {
    expect(partOf(placeInDay(bare))).toBe("afternoon");
  });
});

describe("the parts of a day", () => {
  it("change at noon and at five, and the evening runs past midnight", () => {
    expect(partOf(11 * 60 + 59)).toBe("morning");
    expect(partOf(12 * 60)).toBe("afternoon");
    expect(partOf(17 * 60)).toBe("evening");
    expect(partOf(25 * 60)).toBe("evening");
    expect(partOf(60)).toBe("morning");
  });
});

describe("putting an outfit somewhere", () => {
  it("lands between its neighbours, again and again", () => {
    const after = placeBetween(570, 1170);
    expect(after).toBe(870);
    expect(placeBetween(after, 1170)).toBeGreaterThan(after);
  });

  it("comes last in its part of the day", () => {
    const place = placeAtEnd("afternoon", [570, 780, 1170]);
    expect(place).toBeGreaterThan(780);
    expect(partOf(place)).toBe("afternoon");
    expect(partOf(placeAtEnd("morning", []))).toBe("morning");
    expect(partOf(placeAtEnd("evening", [1600]))).toBe("evening");
  });
});
