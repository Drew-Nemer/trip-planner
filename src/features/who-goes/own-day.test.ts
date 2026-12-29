import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { ownDays } from "./own-day";

const plan = (id: string, over: Partial<Activity> = {}) =>
  ({
    id,
    title: id,
    goers: null,
    day: "2027-06-01",
    start_time: "10:00:00",
    end_time: "12:00:00",
    category: "activity",
    ...over,
  }) as Activity;

const people = [
  { id: "maya", name: "Maya" },
  { id: "theo", name: "Theo" },
];
const pottery = plan("pottery");
const fishing = plan("fishing", { start_time: "11:00:00" });
const dinner = plan("dinner", { start_time: "19:00:00", end_time: null });
const plans = [pottery, fishing, dinner];
const wears = (person_id: string | null, ...on: Activity[]) => ({
  person_id,
  plans: on,
});

describe("ownDays", () => {
  it("puts every plan in everyone's day", () => {
    const goes = ownDays({ people, looks: [], plans });
    expect(plans.every((one) => goes("maya", one))).toBe(true);
    expect(goes(null, dinner)).toBe(true);
  });

  it("goes by who was tapped, then by the names in front", () => {
    const hers = plan("hers", { goers: ["maya"] });
    const his = plan("his", { title: "Theo: fishing" });
    const goes = ownDays({ people, looks: [], plans: [hers, his] });
    expect([goes("maya", hers), goes("theo", hers)]).toEqual([true, false]);
    expect([goes("maya", his), goes("theo", his)]).toEqual([false, true]);
  });

  it("sends each to the plan they have a look for, of two at once", () => {
    const looks = [wears("maya", pottery), wears("theo", fishing)];
    const goes = ownDays({ people, looks, plans });
    expect([goes("maya", pottery), goes("theo", pottery)]).toEqual([
      true,
      false,
    ]);
    expect([goes("maya", fishing), goes("theo", fishing)]).toEqual([
      false,
      true,
    ]);
  });

  it("keeps dinner in the day of whoever has not picked a look yet", () => {
    const goes = ownDays({ people, looks: [wears("maya", dinner)], plans });
    expect(goes("theo", dinner)).toBe(true);
  });

  it("lets a tap for everyone stand over the clothes", () => {
    const both = plan("pottery", { goers: ["maya", "theo"] });
    const looks = [wears("maya", pottery), wears("theo", fishing)];
    const goes = ownDays({ people, looks, plans: [both, fishing] });
    expect(goes("theo", both)).toBe(true);
  });
});
