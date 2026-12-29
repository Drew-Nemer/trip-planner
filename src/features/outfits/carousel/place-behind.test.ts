import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { behind, buildingFor, lightOf, sceneOf } from "./place-behind";

const plan = (title: string, location: string | null = null) =>
  ({ title, location, status: "planned", category: "activity" }) as Activity;

describe("sceneOf", () => {
  it("takes the land the plan itself names", () => {
    expect(sceneOf(plan("Day at the beach"), ["city", "countryside"])).toBe(
      "beach",
    );
  });

  it("is where the trip is when the plan names no land", () => {
    const there = ["snowy-mountains", "mountains", "countryside"] as const;
    expect(sceneOf(plan("Dinner"), [...there])).toBe("snowy-mountains");
    expect(sceneOf(null, [...there])).toBe("snowy-mountains");
  });

  it("keeps the snow of the place for a plan that does not speak of it", () => {
    expect(sceneOf(plan("Walk in the forest"), ["snowy-mountains"])).toBe(
      "snowy-forest",
    );
  });
});

describe("lightOf", () => {
  it("is evening from sunset until sunrise", () => {
    const sun = { rise: 440, set: 985 };
    expect([439, 440, 984, 985].map((at) => lightOf(at, sun))).toEqual([
      "evening",
      "day",
      "day",
      "evening",
    ]);
  });
});

describe("behind", () => {
  it("has no building where the scenery is the place", () => {
    expect(buildingFor(plan("Beach"), "beach")).toBeNull();
    expect(buildingFor(null, "city")).toBeNull();
  });

  it("lights the windows only in the evening", () => {
    const dinner = plan("Dinner");
    const at = (light: "day" | "evening") =>
      behind(dinner, { scene: "city", light }).building;
    expect(at("day")).toMatchObject({ lights: null });
    expect(at("evening")?.lights).not.toBeNull();
  });
});
