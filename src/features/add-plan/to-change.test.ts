import { describe, expect, it } from "vitest";
import {
  FRI,
  lodge,
  MON,
  plan,
  SAT,
  SUN,
} from "@/features/itinerary/test-plans";
import type { Activity } from "@/lib/database.types";
import {
  daysToChange,
  nameOnDay,
  plansIn,
  timeOfPlan,
  whenOfPlan,
} from "./to-change";

const stay = lodge({ title: "Pine Lodge" });
const lunch = plan({ title: "Lunch", day: SAT, start_time: "12:30" });
const rink = plan({ title: "Skating", day: SUN, place_at: 20.5 * 60 });
const all = [stay, lunch, rink];
const names = (days: { day: string; plans: Activity[] }[]) =>
  days.map(({ day, plans }) => [day, ...plans.map(({ title }) => title)]);

describe("the plans there are to change", () => {
  it("leaves out what was skipped and what is only an idea", () => {
    const skipped = plan({ title: "Museum", status: "skipped" });
    const idea = plan({ title: "Sledding", on_shelf: true });
    const day = { day: SAT, activities: [lunch, skipped, idea] };
    expect(
      plansIn([day as unknown as Parameters<typeof plansIn>[0][0]]),
    ).toEqual([lunch]);
  });

  it("has all of them, by day, before the trip", () => {
    expect(names(daysToChange(all, "2027-02-20"))).toEqual([
      [FRI, "Pine Lodge"],
      [SAT, "Lunch"],
      [SUN, "Skating"],
    ]);
  });

  it("has only what isn't over on the way, a stay until its last day", () => {
    expect(names(daysToChange(all, SUN))).toEqual([
      [FRI, "Pine Lodge"],
      [SUN, "Skating"],
    ]);
  });

  it("has all of them again once the trip is over", () => {
    expect(names(daysToChange(all, "2027-03-20"))).toHaveLength(3);
    expect(names(daysToChange([lunch], MON))).toEqual([[SAT, "Lunch"]]);
  });
});

describe("a plan to change", () => {
  it("calls a stay what it is on its day", () => {
    expect(nameOnDay(stay)).toBe("Check in, Pine Lodge");
    expect(nameOnDay(lunch)).toBe("Lunch");
  });

  it("says the hour, the part of the day, or nothing", () => {
    expect(timeOfPlan(lunch)).toBe("12:30 PM");
    expect(timeOfPlan(rink)).toBe("Evening");
    expect(timeOfPlan(plan({ title: "Tea" }))).toBeNull();
    expect(whenOfPlan(lunch)).toEqual({ at: 750 });
    expect(whenOfPlan(rink)).toEqual({ part: "evening" });
  });
});
