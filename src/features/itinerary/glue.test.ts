import { describe, expect, it } from "vitest";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { glueFor } from "./glue";

let count = 0;
function plan(
  title: string,
  start: string | null,
  end: string | null = null,
  more: Partial<Activity> = {},
): Activity {
  count += 1;
  return {
    id: `p${count}`,
    title,
    category: "activity",
    status: "planned",
    day: "2027-01-02",
    end_day: null,
    start_time: start,
    end_time: end,
    travel_minutes: null,
    leave_at: null,
    spare_minutes: null,
    ...more,
  } as Activity;
}
const timing = (more: Partial<PlanTiming>): PlanTiming => ({
  travelMinutes: 18,
  guess: false,
  spareMinutes: 10,
  departs: null,
  from: "the lodge",
  leaveBy: null,
  getReadyBy: null,
  changing: false,
  mode: "drive",
  locked: false,
  ...more,
});

describe("glueFor", () => {
  it("counts free time up to when it is time to leave, not to the plan", () => {
    const ski = plan("Skiing", "09:00", "15:30");
    const dinner = plan("Dinner", "18:00");
    const glue = glueFor(
      [ski, dinner],
      new Map([[dinner.id, timing({ leaveBy: "17:35" })]]),
    );
    expect(glue.get(dinner.id)).toMatchObject({
      free: { minutes: 125, known: true },
      leaveAt: "17:35",
      late: null,
    });
    expect(glue.get(ski.id)?.free).toBeNull();
  });

  it("counts it up to getting ready when that comes first", () => {
    const ski = plan("Skiing", "09:00", "15:30");
    const dinner = plan("Dinner", "18:00");
    const glue = glueFor(
      [ski, dinner],
      new Map([[dinner.id, timing({ leaveBy: "17:35", getReadyBy: "16:50" })]]),
    );
    expect(glue.get(dinner.id)?.free?.minutes).toBe(80);
  });

  it("says the free time is a guess when the plan before has no end", () => {
    const ranch = plan("Horse ranch", "10:00");
    const lunch = plan("Lunch", "13:00", "14:00");
    const glue = glueFor([ranch, lunch], new Map());
    expect(glue.get(lunch.id)?.free).toMatchObject({
      minutes: 90,
      known: false,
    });
  });

  it("takes getting up and checking in as moments, with no length to guess", () => {
    const wake = plan("Wake up", "07:00", null, { category: "downtime" });
    const ski = plan("Skiing", "09:00", "12:00");
    const checkIn = plan("Check in at the lodge", "15:00", "11:00", {
      category: "lodging",
      end_day: "2027-01-03",
    });
    const dinner = plan("Dinner", "19:00");
    const glue = glueFor([wake, ski, checkIn, dinner], new Map());
    expect(glue.get(ski.id)?.free).toMatchObject({ minutes: 120, known: true });
    expect(glue.get(dinner.id)?.free).toMatchObject({
      minutes: 240,
      known: true,
    });
  });

  it("says when it is time to leave before the last plan is over", () => {
    const ski = plan("Skiing", "09:00", "17:45");
    const dinner = plan("Dinner", "18:00");
    const glue = glueFor(
      [ski, dinner],
      new Map([[dinner.id, timing({ leaveBy: "17:35" })]]),
    );
    expect(glue.get(dinner.id)).toMatchObject({
      free: null,
      late: { minutes: 10, title: "Skiing" },
    });
  });

  it("says when two plans overlap, once, and offers no free time there", () => {
    const spa = plan("Spa", "10:00", "14:00");
    const lunch = plan("Lunch", "13:30", "14:30");
    const glue = glueFor(
      [spa, lunch],
      new Map([[lunch.id, timing({ leaveBy: "13:05" })]]),
    );
    expect(glue.get(lunch.id)).toMatchObject({
      overlap: { minutes: 30, title: "Spa" },
      free: null,
      late: null,
    });
  });

  it("calls the time between two legs a wait, not free time", () => {
    const train = plan("Train to Waterbury", "11:30", "19:43", {
      category: "travel",
    });
    const shuttle = plan("Shuttle to the lodge", "20:15", "20:40", {
      category: "travel",
    });
    const glue = glueFor([train, shuttle], new Map());
    expect(glue.get(shuttle.id)).toMatchObject({ wait: 32, free: null });
  });

  it("leaves out a few minutes, and plans that were skipped or have no time", () => {
    const a = plan("Coffee", "09:00", "09:30");
    const b = plan("Shops", "09:40", "10:30");
    const skipped = plan("Museum", "11:00", "12:00", { status: "skipped" });
    const any = plan("Buy gloves", null);
    const glue = glueFor([a, b, skipped, any], new Map());
    expect(glue.get(b.id)?.free).toBeNull();
    expect(glue.get(skipped.id)).toBeUndefined();
    expect(glue.get(any.id)?.free).toBeNull();
  });

  it("lets plans for different people run side by side", () => {
    const shops = plan("Shops", "14:00", "16:00");
    const museum = plan("Museum", "14:30", "16:30");
    const dinner = plan("Dinner", "18:00", "20:00");
    const goes: Record<string, string[]> = {
      [shops.id]: ["maya"],
      [museum.id]: ["june"],
    };
    const day = [shops, museum, dinner];
    const glue = glueFor(day, new Map(), ({ id }) => goes[id] ?? null);
    expect(glue.get(museum.id)).toMatchObject({ overlap: null, free: null });
    // Nobody is free until both are back.
    expect(glue.get(dinner.id)?.free?.minutes).toBe(90);
    // With no word on who goes, two at once is worth saying.
    expect(glueFor(day, new Map()).get(museum.id)?.overlap).toEqual({
      minutes: 90,
      title: "Shops",
    });
  });

  it("still sees a clash past someone else's plan", () => {
    const spa = plan("Spa", "13:00", "17:00");
    const museum = plan("Museum", "13:30", "18:00");
    const drinks = plan("Drinks", "16:30", "17:30");
    const goes: Record<string, string[]> = {
      [spa.id]: ["maya"],
      [museum.id]: ["june"],
      [drinks.id]: ["maya"],
    };
    const glue = glueFor(
      [spa, museum, drinks],
      new Map(),
      ({ id }) => goes[id] ?? null,
    );
    expect(glue.get(drinks.id)?.overlap).toEqual({ minutes: 30, title: "Spa" });
  });
});
