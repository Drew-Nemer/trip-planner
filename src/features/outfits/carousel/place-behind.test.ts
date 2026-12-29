import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { behind, buildingFor, lightOf } from "./place-behind";

const plan = (title: string, location: string | null = null) =>
  ({ title, location, status: "planned", category: "activity" }) as Activity;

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
