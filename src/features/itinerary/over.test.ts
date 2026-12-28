import { describe, expect, it } from "vitest";
import { planOver } from "./over";

type Plan = Parameters<typeof planOver>[0];
const plan = (changes: Partial<Plan> = {}): Plan => ({
  status: "planned",
  category: "food",
  day: "2027-01-02",
  end_day: null,
  start_time: "19:00:00",
  end_time: "21:00:00",
  ...changes,
});
const at = (today: string, hour: number) => ({ today, minutes: hour * 60 });

describe("planOver", () => {
  it("goes by the end time on its day, and by the date after it", () => {
    expect(planOver(plan(), at("2027-01-02", 20.9))).toBe(false);
    expect(planOver(plan(), at("2027-01-02", 21))).toBe(true);
    expect(planOver(plan(), at("2027-01-01", 23))).toBe(false);
    expect(planOver(plan(), at("2027-01-03", 0))).toBe(true);
  });

  it("gives a plan with no end an hour", () => {
    const open = plan({ end_time: null });
    expect(planOver(open, at("2027-01-02", 19.5))).toBe(false);
    expect(planOver(open, at("2027-01-02", 20))).toBe(true);
  });

  it("waits for the day to pass when there is no time, or it runs past midnight", () => {
    const untimed = plan({ start_time: null, end_time: null });
    expect(planOver(untimed, at("2027-01-02", 23))).toBe(false);
    expect(planOver(untimed, at("2027-01-03", 0))).toBe(true);
    const late = plan({ start_time: "22:00:00", end_time: "01:00:00" });
    expect(planOver(late, at("2027-01-02", 23.9))).toBe(false);
  });

  it("ends a stay at check-out, not on its first night", () => {
    const stay = plan({
      category: "lodging",
      start_time: "16:00:00",
      end_time: "11:00:00",
      end_day: "2027-01-04",
    });
    expect(planOver(stay, at("2027-01-02", 23))).toBe(false);
    expect(planOver(stay, at("2027-01-04", 10))).toBe(false);
    expect(planOver(stay, at("2027-01-04", 11))).toBe(true);
  });

  it("counts one marked done at any time, and never one nobody went to", () => {
    expect(planOver(plan({ status: "done" }), null)).toBe(true);
    expect(planOver(plan(), null)).toBe(false);
    expect(planOver(plan({ status: "idea" }), at("2027-02-01", 0))).toBe(false);
    expect(planOver(plan({ status: "skipped" }), at("2027-02-01", 0))).toBe(
      false,
    );
  });
});
