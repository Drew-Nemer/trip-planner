import { describe, expect, it, vi } from "vitest";
import type { ActivityCategory } from "@/lib/database.types";
import { sceneOf } from "./scene-pictures";

// The tests can't open pictures, so each one stands in as its name.
vi.mock("@/components/kit/day", () => ({
  SCENES: new Proxy({}, { get: (_, name) => String(name) }),
}));

describe("sceneOf", () => {
  const show = (title: string, category: ActivityCategory) =>
    sceneOf({ title, category }, true);

  it("has a picture for every kind of plan but an unnamed other", () => {
    const kinds: ActivityCategory[] = [
      "travel",
      "lodging",
      "food",
      "activity",
      "photo",
      "downtime",
    ];
    for (const category of kinds) {
      expect(show("Something", category), category).toBeTruthy();
    }
    expect(show("Something", "other")).toBeUndefined();
  });

  it("goes by the name before the category", () => {
    expect(show("Taxi to the airport", "travel")).toBe("taxi");
    expect(show("Flight home", "travel")).toBe("plane");
    expect(show("Hot cocoa", "food")).toBe("coffee");
    expect(show("Gondola ride", "activity")).toBe("gondola");
    expect(show("Ski lesson", "activity")).toBe("ski");
    expect(show("Ice skating", "activity")).toBe("skate");
  });

  it("shows no snow where there is none", () => {
    const cabin = { title: "Cabin", category: "lodging" } as const;
    expect(sceneOf(cabin, true)).toBe("inn");
    expect(sceneOf(cabin, false)).toBe("innGreen");
  });
});
