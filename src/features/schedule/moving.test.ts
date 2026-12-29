import { describe, expect, it } from "vitest";
import type { CalendarDay } from "./calendar-plan";
import { isSameSlot, slotAt, withMoves } from "./moving";
import { planOf } from "./plan-for-tests";

const dayOf = (day: string, plans: CalendarDay["plans"]): CalendarDay => ({
  day,
  high: null,
  plans,
  stands: [],
  tonight: null,
  isStayMissing: false,
});
const garden = planOf("garden", [10, 11.5]);

describe("slotAt", () => {
  it("keeps how long a plan takes", () => {
    expect(slotAt(garden, "2027-06-14", 13 * 60)).toMatchObject({
      day: "2027-06-14",
      start_time: expect.stringMatching(/^13:00/),
      end_time: expect.stringMatching(/^14:30/),
    });
  });

  it("gives an hour to a plan that had none", () => {
    const spa = planOf("spa", null);
    expect(slotAt(spa, spa.day, 15 * 60)).toMatchObject({
      start_time: expect.stringMatching(/^15:00/),
      end_time: null,
    });
  });
});

it("tells a move from putting it back where it was", () => {
  const same = slotAt(garden, garden.day, 10 * 60);
  expect(isSameSlot(garden.slot, same)).toBe(true);
  expect(isSameSlot(garden.slot, slotAt(garden, garden.day, 615))).toBe(false);
});

describe("withMoves", () => {
  const days = [
    dayOf("2027-06-12", [planOf("coffee", [9, 10]), garden]),
    dayOf("2027-06-13", [planOf("lunch", [13, 14])]),
  ];
  const to = slotAt(garden, "2027-06-13", 12 * 60);

  it("shows a plan on its new day, in its place among the others", () => {
    const [before, after] = withMoves(days, [{ id: "garden", to }]);
    expect(before.plans.map(({ key }) => key)).toEqual(["coffee"]);
    expect(after.plans.map(({ key }) => key)).toEqual(["garden", "lunch"]);
    expect(after.plans[0]).toMatchObject({ start: 720, end: 810 });
  });

  it("leaves everything alone when the plan is gone", () => {
    expect(withMoves(days, [{ id: "deleted", to }])).toEqual(days);
  });
});
