import { describe, expect, it } from "vitest";
import type { Leg } from "@/features/stops/route";
import type { Activity, Stop } from "@/lib/database.types";
import { nightScene } from "./night";

const leg = (place: string): Leg => ({
  stop: { place } as Stop,
  from: "2027-06-12",
  to: "2027-06-14",
});
const plan = (title: string, day = "2027-06-13") =>
  ({ title, day, location: null, status: "planned" }) as Activity;

describe("nightScene", () => {
  it("keeps a known city a city, whatever is planned there", () => {
    const plans = [plan("Kayaks on the lake"), plan("Lunch by the lake")];
    expect(nightScene(leg("Seattle, WA"), [], plans)).toBe("harbor-city");
  });

  it("asks the plans made there about any other place", () => {
    const plans = [
      plan("Ski lesson"),
      plan("Surf lesson", "2027-06-20"),
      plan("Beach walk", "2027-06-21"),
    ];
    expect(nightScene(leg("Stowe, VT"), [], plans)).toBe("snowy-mountains");
  });

  it("goes by the whole trip when it has no stops", () => {
    expect(nightScene(undefined, ["Snow weekend"], [])).toBe("snowy-mountains");
  });

  it("draws open country when nothing tells", () => {
    expect(nightScene(leg("Springfield"), [], [])).toBe("countryside");
  });
});
