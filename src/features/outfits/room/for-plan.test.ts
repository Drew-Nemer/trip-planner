import { describe, expect, it } from "vitest";
import type { Slot } from "../garments";
import { type Air, forPlan, type Mood, moodOf } from "./for-plan";

const closet = (
  [
    ["Black slip dress", "dress"],
    ["Camel coat", "layer"],
    ["Red puffer jacket", "layer"],
    ["Cream cable knit sweater", "top"],
    ["Pink corset top", "top"],
    ["White tank top", "top"],
    ["Plaid skirt", "bottom"],
    ["Blue jeans", "bottom"],
    ["Ski pants", "bottom"],
    ["Black heels", "shoes"],
    ["Snow boots", "shoes"],
    ["Sandals", "shoes"],
    ["Flannel pajamas", "top"],
    ["Black bikini", "extra"],
    ["Black thong", "under"],
  ] as [string, Slot][]
).map(([name, slot]) => ({ id: name, name, slot }));

const cold: Air = { degrees: 28, feels: "cold" };
const hot: Air = { degrees: 88, feels: "hot" };
const first = (mood: Mood, air: Air | null, from = closet) =>
  forPlan(from, mood, air).first.map(({ name }) => name);

describe("the mood of a plan", () => {
  it("comes from the closest thing its picture shows", () => {
    expect(moodOf(["dinner", "meal"])).toBe("dressy");
    expect(moodOf(["ski", "snow", "outdoors"])).toBe("active");
    expect(moodOf(["swim", "water"])).toBe("water");
    expect(moodOf(["museum"])).toBe("usual");
    expect(moodOf([])).toBe("usual");
  });
});

describe("what hangs first for a plan", () => {
  it("is a dress, a coat and another idea for a cold dinner, with shoes", () => {
    const [main, over, other, shoes] = first("dressy", cold);
    expect([main, over]).toEqual(["Black slip dress", "Camel coat"]);
    expect(closet.find(({ name }) => name === other)?.slot).toBe("top");
    expect(shoes).toBe("Black heels");
  });

  it("is warm and sporty for the snow", () => {
    const pieces = first("active", cold);
    expect(pieces).toContain("Red puffer jacket");
    expect(pieces).toContain("Ski pants");
    expect(pieces).toContain("Snow boots");
    expect(pieces).not.toContain("Pink corset top");
  });

  it("has nothing to go over it when it is hot", () => {
    const pieces = first("usual", hot);
    expect(pieces).not.toContain("Camel coat");
    expect(pieces).not.toContain("Red puffer jacket");
    expect(pieces).not.toContain("Cream cable knit sweater");
  });

  it("keeps nightclothes and swimwear for the night and the water", () => {
    for (const mood of ["dressy", "active", "usual"] as const) {
      expect(first(mood, null)).not.toContain("Flannel pajamas");
      expect(first(mood, null)).not.toContain("Black bikini");
    }
    expect(first("sleep", null)).toContain("Flannel pajamas");
  });

  it("never begins with underwear, and leaves nothing out", () => {
    const { first, rest } = forPlan(closet, "dressy", cold);
    expect(first.map(({ slot }) => slot)).not.toContain("under");
    expect([...first, ...rest]).toHaveLength(closet.length);
    expect(new Set([...first, ...rest]).size).toBe(closet.length);
  });

  it("makes do with a small closet, or none", () => {
    expect(
      first(
        "dressy",
        cold,
        closet.filter(({ slot }) => slot === "bottom"),
      ),
    ).toHaveLength(3);
    expect(first("dressy", cold, [])).toEqual([]);
  });
});
