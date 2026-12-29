import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { readShow, shows } from "./show";

const plan = (
  category: Activity["category"],
  status: Activity["status"] = "planned",
) => ({ category, status });

describe("readShow", () => {
  it("reads a tab from the address", () => {
    expect(readShow("stays")).toBe("stays");
    expect(readShow("maybe")).toBe("maybe");
  });

  it("shows everything for anything it does not know", () => {
    expect(readShow(undefined)).toBe("all");
    expect(readShow("nonsense")).toBe("all");
    expect(readShow(["stays", "food"])).toBe("all");
    expect(readShow("toString")).toBe("all");
  });
});

describe("shows", () => {
  it("puts every plan under All", () => {
    expect(shows("all", plan("lodging"))).toBe(true);
    expect(shows("all", plan("photo", "idea"))).toBe(true);
  });

  it("sorts plans by kind", () => {
    expect(shows("stays", plan("lodging"))).toBe(true);
    expect(shows("stays", plan("food"))).toBe(false);
    expect(shows("travel", plan("travel"))).toBe(true);
    expect(shows("food", plan("food"))).toBe(true);
    expect(shows("food", plan("travel"))).toBe(false);
  });

  it("counts everything else as a thing to do", () => {
    for (const category of [
      "activity",
      "photo",
      "downtime",
      "other",
    ] as const) {
      expect(shows("todo", plan(category))).toBe(true);
    }
    expect(shows("todo", plan("lodging"))).toBe(false);
    expect(shows("todo", plan("travel"))).toBe(false);
    expect(shows("todo", plan("food"))).toBe(false);
  });

  it("keeps Maybes to plans not decided yet, of any kind", () => {
    expect(shows("maybe", plan("food", "idea"))).toBe(true);
    expect(shows("maybe", plan("food"))).toBe(false);
    expect(shows("maybe", plan("food", "booked"))).toBe(false);
  });
});
