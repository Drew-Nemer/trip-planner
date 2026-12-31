import { describe, expect, it } from "vitest";
import { dayContext } from "@/features/itinerary/day-problems";
import { byTime } from "@/features/itinerary/days";
import {
  dinner,
  PLACES,
  plan,
  SAT,
  SUN,
} from "@/features/itinerary/test-plans";
import type { Activity } from "@/lib/database.types";
import { put, type Spot, whereOf } from "./place";

const lunch = plan({
  title: "Lunch",
  category: "food",
  start_time: "12:00",
  end_time: "13:00",
  ...PLACES.rink,
});
const evening = dinner();
const idea = (fields: Partial<Activity> = {}) =>
  plan({
    title: "Skating",
    status: "idea",
    on_shelf: true,
    ...PLACES.rink,
    ...fields,
  });

/** The day as it reads once the change is made. */
function after(plans: Activity[], moved: Activity, spot: Spot) {
  const changes = put(moved, spot, plans, dayContext(plans));
  const all = plans.some(({ id }) => id === moved.id)
    ? plans
    : [...plans, moved];
  const next = all.map((each) => ({
    ...each,
    ...changes.find(({ id }) => id === each.id),
  }));
  return {
    changes,
    titles: next
      .filter((each) => !each.on_shelf && each.day === SAT)
      .sort(byTime)
      .map(({ title }) => title),
  };
}

describe("an idea dropped in free time", () => {
  it("gets the first good time in it and becomes a plan", () => {
    const { changes } = after([lunch, evening], idea(), {
      to: "gap",
      day: SAT,
      from: 780,
      until: 1140,
    });
    expect(changes).toEqual([
      expect.objectContaining({
        day: SAT,
        start_time: "13:00",
        // Nobody said how long it takes, so nothing is made up.
        end_time: null,
        status: "planned",
        on_shelf: false,
        place_at: null,
      }),
    ]);
  });

  it("waits for the hour such a thing is usually at", () => {
    const [change] = after([lunch], idea({ title: "Dinner at the inn" }), {
      to: "gap",
      day: SAT,
      from: 780,
      until: null,
    }).changes;
    expect(change.start_time).toBe("17:00");
  });

  it("still goes there when it is too short", () => {
    const [change] = after([lunch, evening], idea(), {
      to: "gap",
      day: SAT,
      from: 1085,
      until: 1140,
    }).changes;
    expect(change.start_time).toBe("18:15");
  });
});

describe("a plan dropped beside another", () => {
  it("stands after it with no time", () => {
    const moved = idea();
    const { changes, titles } = after([lunch, evening], moved, {
      to: "beside",
      plan: lunch.id,
      side: "after",
    });
    expect(titles).toEqual(["Lunch", "Skating", "Dinner"]);
    expect(changes[0]).toMatchObject({
      start_time: null,
      place_at: 780,
      status: "planned",
    });
  });

  it("stands before the first plan of the day", () => {
    const { titles, changes } = after([lunch, evening], idea(), {
      to: "beside",
      plan: lunch.id,
      side: "before",
    });
    expect(titles).toEqual(["Skating", "Lunch", "Dinner"]);
    expect(changes[0].place_at).toBe(660);
  });

  it("goes between two plans that touch", () => {
    const right = plan({ title: "Museum", start_time: "13:00" });
    expect(
      after([lunch, right], idea(), {
        to: "beside",
        plan: right.id,
        side: "before",
      }).titles,
    ).toEqual(["Lunch", "Skating", "Museum"]);
  });

  it("makes room when others have no time either", () => {
    const one = plan({ title: "One", place_at: 780 });
    const two = plan({ title: "Two", place_at: 781 });
    const { titles, changes } = after([lunch, one, two, evening], idea(), {
      to: "beside",
      plan: two.id,
      side: "before",
    });
    expect(titles).toEqual(["Lunch", "One", "Skating", "Two", "Dinner"]);
    expect(changes[0]).toMatchObject({ status: "planned" });
    expect(changes).toHaveLength(3);
  });

  it("loses the time it had, and moves to that day", () => {
    const moved = plan({ title: "Skating", day: SUN, start_time: "17:30" });
    const { titles, changes } = after([lunch, evening, moved], moved, {
      to: "beside",
      plan: evening.id,
      side: "after",
    });
    expect(titles).toEqual(["Lunch", "Dinner", "Skating"]);
    expect(changes[0]).toMatchObject({ day: SAT, start_time: null });
  });

  it("keeps a time that says the same", () => {
    const moved = plan({
      title: "Skating",
      start_time: "14:00",
      end_time: "15:00",
    });
    for (const spot of [
      { to: "beside", plan: lunch.id, side: "after" },
      { to: "beside", plan: evening.id, side: "before" },
    ] as const) {
      expect(after([lunch, evening, moved], moved, spot).changes).toEqual([
        whereOf(moved),
      ]);
    }
  });

  it("keeps it when others start at the same time", () => {
    const spa = plan({ title: "Spa", start_time: lunch.start_time });
    const kayaks = plan({ title: "Kayaks", start_time: "14:00" });
    const moved = plan({ title: "Skating", start_time: "14:00" });
    for (const next of [lunch, spa]) {
      const { changes } = after([lunch, spa, kayaks, evening, moved], moved, {
        to: "beside",
        plan: next.id,
        side: "after",
      });
      expect(changes).toEqual([whereOf(moved)]);
    }
  });

  it("keeps it on another day too", () => {
    const moved = plan({ title: "Skating", day: SUN, start_time: "14:00" });
    const { titles, changes } = after([lunch, evening, moved], moved, {
      to: "beside",
      plan: lunch.id,
      side: "after",
    });
    expect(titles).toEqual(["Lunch", "Skating", "Dinner"]);
    expect(changes[0]).toMatchObject({ day: SAT, start_time: "14:00" });
  });
});

describe("the other places", () => {
  it("keeps the time on another day", () => {
    expect(
      put(evening, { to: "day", day: SUN }, [evening], dayContext([])),
    ).toEqual([
      expect.objectContaining({
        day: SUN,
        start_time: "19:00",
        place_at: null,
      }),
    ]);
  });

  it("leaves a maybe a maybe when it only changes days", () => {
    const maybe = plan({ title: "Spa", status: "idea" });
    const [there] = put(maybe, { to: "day", day: SUN }, [], dayContext([]));
    expect(there.status).toBe("idea");
    const [placed] = put(
      maybe,
      { to: "part", day: SUN, at: 900 },
      [],
      dayContext([]),
    );
    expect(placed).toMatchObject({ status: "planned", place_at: 900 });
  });

  it("goes back to the shelf without a time", () => {
    expect(put(evening, { to: "shelf" }, [evening], dayContext([]))).toEqual([
      expect.objectContaining({
        on_shelf: true,
        status: "idea",
        start_time: null,
        end_time: null,
        place_at: null,
      }),
    ]);
  });

  it("keeps its length at a suggested time", () => {
    expect(
      put(evening, { to: "time", day: SUN, at: 1080 }, [], dayContext([])),
    ).toEqual([
      expect.objectContaining({
        day: SUN,
        start_time: "18:00",
        end_time: "19:30",
      }),
    ]);
  });
});
