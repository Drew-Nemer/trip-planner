import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { placedBeside, placelessOf } from "./placeless";

const plan = (fields: Partial<Activity>) =>
  ({
    id: "lesson",
    title: "Ski lesson",
    category: "activity",
    day: "2027-01-02",
    start_time: null,
    place_at: null,
    location: null,
    goes_to: null,
    ...fields,
  }) as Activity;

describe("placelessOf", () => {
  it("says when it is, by its hour or its part of the day", () => {
    expect(placelessOf(plan({ start_time: "10:30:00" }))?.at).toBe(630);
    expect(placelessOf(plan({ place_at: 900 }))?.at).toBe(900);
    expect(placelessOf(plan({ place_at: 0 }))?.at).toBe(0);
    expect(placelessOf(plan({}))?.at).toBeNull();
  });

  it("is null for a plan that has a place", () => {
    expect(placelessOf(plan({ location: "Stowe" }))).toBeNull();
    expect(placelessOf(plan({ goes_to: "home" }))).toBeNull();
  });
});

it("looks at the other plans with a place, and at every stay", () => {
  const plans = [
    plan({ location: "Stowe" }),
    plan({ id: "skiing", location: "Stowe" }),
    plan({ id: "nap" }),
    plan({ id: "hotel", category: "lodging" }),
  ];
  expect(placedBeside(plans, "lesson").map(({ id }) => id)).toEqual([
    "skiing",
    "hotel",
  ]);
});
