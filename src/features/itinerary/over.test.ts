import { describe, expect, it } from "vitest";
import { isPlanOver, overAt, stampOf } from "./over";

type Plan = Parameters<typeof isPlanOver>[0];
const plan = (changes: Partial<Plan> = {}): Plan => ({
  id: "dinner",
  status: "planned",
  category: "food",
  day: "2027-01-02",
  end_day: null,
  start_time: "19:00:00",
  end_time: "21:00:00",
  ...changes,
});
const at = (today: string, hour: number) => ({
  today,
  minutes: Math.round(hour * 60),
});
const over = (
  one: Plan,
  now: ReturnType<typeof at> | null,
  rest: Plan[] = [],
) => isPlanOver(one, [one, ...rest], now);

describe("isPlanOver", () => {
  it("goes by the end time on its day, and by the date after it", () => {
    expect(over(plan(), at("2027-01-02", 20.9))).toBe(false);
    expect(over(plan(), at("2027-01-02", 21))).toBe(true);
    expect(over(plan(), at("2027-01-01", 23))).toBe(false);
    expect(over(plan(), at("2027-01-03", 0))).toBe(true);
  });

  it("ends a plan with no end when the next one starts", () => {
    const open = plan({ end_time: null });
    const show = plan({ id: "show", start_time: "20:30:00" });
    expect(over(open, at("2027-01-02", 20), [show])).toBe(false);
    expect(over(open, at("2027-01-02", 20.5), [show])).toBe(true);
  });

  it("or when the day ends, if nothing that is happening follows", () => {
    const open = plan({ end_time: null });
    const maybe = plan({ id: "m", start_time: "20:00:00", status: "idea" });
    const off = plan({ id: "s", start_time: "20:00:00", status: "skipped" });
    const earlier = plan({ id: "e", start_time: "12:00:00" });
    const rest = [maybe, off, earlier];
    expect(over(open, at("2027-01-02", 23.98), rest)).toBe(false);
    expect(over(open, at("2027-01-03", 0), rest)).toBe(true);
  });

  it("waits for the day to pass when there is no time at all", () => {
    const untimed = plan({ start_time: null, end_time: null });
    expect(over(untimed, at("2027-01-02", 23.98))).toBe(false);
    expect(over(untimed, at("2027-01-03", 0))).toBe(true);
  });

  it("follows a plan past midnight", () => {
    const late = plan({ start_time: "22:00:00", end_time: "01:00:00" });
    expect(over(late, at("2027-01-02", 23.98))).toBe(false);
    expect(over(late, at("2027-01-03", 0.5))).toBe(false);
    expect(over(late, at("2027-01-03", 1))).toBe(true);
  });

  it("ends a stay at check-out, not on its first night", () => {
    const stay = plan({
      category: "lodging",
      start_time: "16:00:00",
      end_time: "11:00:00",
      end_day: "2027-01-04",
    });
    const dinner = plan({ id: "d" });
    expect(over(stay, at("2027-01-02", 23), [dinner])).toBe(false);
    expect(over(stay, at("2027-01-04", 10), [dinner])).toBe(false);
    expect(over(stay, at("2027-01-04", 11), [dinner])).toBe(true);
  });

  it("counts one marked done at any time, and never one nobody went to", () => {
    expect(over(plan({ status: "done" }), null)).toBe(true);
    expect(over(plan(), null)).toBe(false);
    expect(over(plan({ status: "idea" }), at("2027-02-01", 0))).toBe(false);
    expect(over(plan({ status: "skipped" }), at("2027-02-01", 0))).toBe(false);
  });
});

describe("overAt", () => {
  it("is a time that compares with a clock's", () => {
    expect(overAt(plan(), [])).toBe("2027-01-02T21:00");
    expect(stampOf({ today: "2027-01-02", minutes: 545 })).toBe(
      "2027-01-02T09:05",
    );
  });
});
