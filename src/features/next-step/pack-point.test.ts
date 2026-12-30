import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { packPoint } from "./pack-point";

const plan = (title: string, more: Partial<Activity> = {}) =>
  ({
    id: title,
    title,
    day: "2027-01-09",
    status: "planned",
    category: "activity",
    on_shelf: false,
    ...more,
  }) as Activity;

const PLANS = [
  plan("Drive to Pine Hollow", { category: "travel" }),
  plan("Check in at Pine Lodge", { category: "lodging" }),
  plan("Lunch on the way", { category: "food" }),
  plan("Skiing"),
  plan("Horse riding"),
  plan("Dinner at The Copper Pot", { category: "food" }),
];

const point = (more: Partial<Parameters<typeof packPoint>[0]> = {}) =>
  packPoint({ spaceKey: "k", tripId: "t", plans: PLANS, listed: 0, ...more });

describe("the step from the plans into packing", () => {
  it("names what they are packing for, and opens what to bring", () => {
    expect(point()).toEqual({
      is: "pack",
      id: "pack",
      title: "No packing list yet",
      about: "See what to bring for skiing, horse riding, and dinner",
      href: "/s/k/t/t/packing?start=ideas",
    });
  });

  it("still reads well when no name is short enough", () => {
    const plans = ["one", "two", "three"].map((which) =>
      plan(`See the ${which} with everybody from the office`),
    );
    expect(point({ plans })?.about).toBe("See what to bring for your plans");
  });

  it("waits until there is something to pack for", () => {
    expect(point({ plans: PLANS.slice(0, 4) })).toBeNull();
    const skipped = PLANS.map((one) => ({
      ...one,
      status: "skipped" as const,
    }));
    expect(point({ plans: skipped })).toBeNull();
  });

  it("is gone once something is on the list", () => {
    expect(point({ listed: 1 })).toBeNull();
  });
});
