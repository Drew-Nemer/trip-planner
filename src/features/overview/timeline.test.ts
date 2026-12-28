import { describe, expect, it } from "vitest";
import type { ActivityStatus } from "@/lib/database.types";
import {
  formatCountdown,
  leaveCue,
  splitDay,
  toMinutes,
  tripStage,
} from "./timeline";

function plan(
  title: string,
  start_time: string | null = null,
  end_time: string | null = null,
  status: ActivityStatus = "planned",
) {
  return { title, start_time, end_time, status };
}

const at = (clock: string) => toMinutes(clock);
const titles = (plans: { title: string }[]) => plans.map((p) => p.title);

describe("splitDay", () => {
  const day = [
    plan("Breakfast", "08:30:00", "09:15:00"),
    plan("Ski lesson", "10:00:00", "12:00:00", "booked"),
    plan("Lunch", "13:00:00"),
    plan("Photos", "15:30:00"),
    plan("Dinner", "19:30:00", null, "booked"),
    plan("Hot chocolate walk"),
    plan("Sleigh ride?", null, null, "idea"),
    plan("Museum", "11:00:00", null, "skipped"),
  ];

  it("puts a plan under way in now and the first one ahead in next", () => {
    const split = splitDay(day, at("10:45"));
    expect(titles(split.earlier)).toEqual(["Breakfast"]);
    expect(titles(split.now)).toEqual(["Ski lesson"]);
    expect(split.next?.title).toBe("Lunch");
    expect(titles(split.later)).toEqual(["Photos", "Dinner"]);
  });

  it("has nothing in now between two plans", () => {
    const split = splitDay(day, at("12:20"));
    expect(split.now).toEqual([]);
    expect(split.next?.title).toBe("Lunch");
    expect(titles(split.earlier)).toEqual(["Breakfast", "Ski lesson"]);
  });

  it("ends a plan with no end time after two hours", () => {
    expect(titles(splitDay(day, at("14:59")).now)).toEqual(["Lunch"]);
    expect(splitDay(day, at("15:00")).now).toEqual([]);
  });

  it("ends a plan with no end time when the next one starts, if sooner", () => {
    const close = [plan("Coffee", "09:00:00"), plan("Hike", "09:45:00")];
    const split = splitDay(close, at("09:50"));
    expect(titles(split.earlier)).toEqual(["Coffee"]);
    expect(titles(split.now)).toEqual(["Hike"]);
  });

  it("keeps untimed plans and ideas apart, and drops skipped ones", () => {
    const split = splitDay(day, at("07:00"));
    expect(titles(split.anytime)).toEqual(["Hot chocolate walk"]);
    expect(titles(split.maybes)).toEqual(["Sleigh ride?"]);
    const everything = Object.values(split).flat();
    expect(everything).not.toContainEqual(
      expect.objectContaining({ title: "Museum" }),
    );
  });

  it("treats a plan ticked off early as over", () => {
    const split = splitDay(
      [
        plan("Lunch", "13:00:00", null, "done"),
        plan("Walk", null, null, "done"),
      ],
      at("12:00"),
    );
    expect(titles(split.earlier)).toEqual(["Walk", "Lunch"]);
    expect(split.next).toBeNull();
  });

  it("carries a plan past midnight", () => {
    const split = splitDay(
      [plan("Dancing", "22:00:00", "01:00:00")],
      at("23:30"),
    );
    expect(titles(split.now)).toEqual(["Dancing"]);
  });

  it("orders timed plans by the clock whatever order they arrive in", () => {
    const split = splitDay(
      [plan("Dinner", "19:00:00"), plan("Lunch", "12:00:00")],
      at("08:00"),
    );
    expect(split.next?.title).toBe("Lunch");
    expect(titles(split.later)).toEqual(["Dinner"]);
  });
});

describe("formatCountdown", () => {
  it.each([
    [0, "now"],
    [-5, "now"],
    [12, "in 12 min"],
    [60, "in 1 hr"],
    [80, "in 1 hr 20 min"],
  ])("%i minutes reads %s", (minutes, text) => {
    expect(formatCountdown(minutes)).toBe(text);
  });
});

describe("leaveCue", () => {
  it("counts down to the time to leave, then says it is time", () => {
    expect(leaveCue("12:40", at("12:15"))).toBe("Leave in 25 min");
    expect(leaveCue("12:40", at("12:40"))).toBe("Time to leave");
    expect(leaveCue(null, at("12:00"))).toBeNull();
  });
});

describe("tripStage", () => {
  it("knows before, during and after", () => {
    expect(tripStage("2027-01-01", "2027-01-03", "2026-12-28")).toEqual({
      phase: "before",
      daysAway: 4,
    });
    expect(tripStage("2027-01-01", "2027-01-03", "2027-01-02")).toEqual({
      phase: "during",
      dayNumber: 2,
      length: 3,
      lastDay: false,
    });
    expect(tripStage("2027-01-01", "2027-01-03", "2027-01-03")).toMatchObject({
      phase: "during",
      lastDay: true,
    });
    expect(tripStage("2027-01-01", "2027-01-03", "2027-01-04")).toEqual({
      phase: "after",
    });
  });
});
