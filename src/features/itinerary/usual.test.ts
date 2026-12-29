import { describe, expect, it } from "vitest";
import { usualFor } from "./usual";

const NOON = 12 * 60;

describe("usualFor", () => {
  it("takes skiing for a morning", () => {
    expect(usualFor({ title: "Skiing", category: "activity" }).from).toBe(540);
    expect(
      usualFor({ title: "Ski day at Killington", category: "activity" }),
    ).toMatchObject({ minutes: 360 });
  });

  it("takes what comes after skiing for later in the day", () => {
    for (const plan of [
      { title: "Après-ski drinks", category: "food" },
      { title: "Apres ski", category: "activity" },
      { title: "Burgers at the ski lodge", category: "food" },
    ] as const) {
      expect(usualFor(plan).to, plan.title).toBeGreaterThan(NOON + 6 * 60);
    }
  });

  it("goes by the meal in a name before anything else in it", () => {
    expect(
      usualFor({ title: "Lunch at the ski lodge", category: "food" }),
    ).toMatchObject({ minutes: 75, to: 14 * 60 });
  });
});
