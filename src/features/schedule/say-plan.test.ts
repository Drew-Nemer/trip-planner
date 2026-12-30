import { expect, it } from "vitest";
import { planOf } from "./plan-for-tests";
import { sayPlan } from "./say-plan";

it("says when a plan is, or its part of the day", () => {
  expect(sayPlan(planOf("Lunch", [13, 14]))).toBe("Lunch, 1 pm to 2 pm");
  expect(sayPlan(planOf("Spa", null, { place: 900, part: "Afternoon" }))).toBe(
    "Spa, afternoon",
  );
  expect(sayPlan(planOf("Postcards", null))).toBe("Postcards, any time");
});
