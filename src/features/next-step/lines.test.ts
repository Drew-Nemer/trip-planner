import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { packLine } from "./lines";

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

const said = (more: Partial<Parameters<typeof packLine>[0]> = {}) =>
  packLine({
    spaceKey: "k",
    trip: { id: "t", start_date: "2027-01-08" },
    plans: PLANS,
    today: "2027-01-06",
    listed: 0,
    ...more,
  });

describe("the line from the plans into packing", () => {
  it("names what they are packing for, and opens what to bring", () => {
    expect(said()).toEqual({
      title: "Ready to pack?",
      line: "See what to bring for skiing, horse riding, and dinner.",
      href: "/s/k/t/t/packing?start=ideas",
    });
  });

  it("still reads well when no name is short enough", () => {
    const plans = ["one", "two", "three"].map((which) =>
      plan(`See the ${which} with everybody from the office`),
    );
    expect(said({ plans })?.line).toBe("See what to bring for your plans.");
  });

  it("waits until there is something to pack for", () => {
    expect(said({ plans: PLANS.slice(0, 4) })).toBeNull();
    const skipped = PLANS.map((one) => ({
      ...one,
      status: "skipped" as const,
    }));
    expect(said({ plans: skipped })).toBeNull();
  });

  it("is gone once something is on the list, and once they leave", () => {
    expect(said({ listed: 1 })).toBeNull();
    expect(said({ today: "2027-01-08" })).toBeNull();
    expect(said({ today: null })).toBeNull();
  });
});
