import { describe, expect, it } from "vitest";
import { sceneryFor } from "./scenery";

const plans = (...titles: string[]) =>
  titles.map((title) => ({
    title,
    location: null,
    status: "planned" as const,
  }));

describe("sceneryFor", () => {
  it("draws snowy mountains for a ski trip", () => {
    expect(
      sceneryFor({
        places: ["Vermont"],
        plans: plans("Ski at Spruce Peak", "Fondue dinner", "Museum"),
      }),
    ).toEqual(["snowy-mountains", "mountains", "countryside"]);
  });

  it("draws the beach, the city and the lake", () => {
    expect(
      sceneryFor({ places: ["Miami Beach"], plans: plans("Dinner") })[0],
    ).toBe("beach");
    expect(
      sceneryFor({ places: ["New York City"], plans: plans("Museum") })[0],
    ).toBe("city");
    expect(
      sceneryFor({ places: ["Tahoe"], plans: plans("Kayak", "Lake house") }),
    ).toEqual(["lake", "forest", "countryside"]);
  });

  it("puts snow on a city only when a plan mentions it", () => {
    const places = ["Quebec City"];
    expect(sceneryFor({ places, plans: plans("Museum") })[0]).toBe("city");
    expect(
      sceneryFor({ places, plans: plans("Museum", "Ice skating") })[0],
    ).toBe("snowy-city");
  });

  it("lets the trip's own name outweigh one plan", () => {
    expect(
      sceneryFor({ places: ["Beach week"], plans: plans("Museum") })[0],
    ).toBe("beach");
  });

  it("leaves out skipped plans", () => {
    expect(
      sceneryFor({
        places: ["Vermont"],
        plans: [{ title: "Ski", location: null, status: "skipped" }],
      }),
    ).toEqual(["countryside"]);
  });

  it("falls back to countryside when nothing gives a clue", () => {
    expect(sceneryFor({ places: [], plans: [] })).toEqual(["countryside"]);
  });

  it("gives the same answer every time it is asked", () => {
    const trip = { places: ["Stowe"], plans: plans("Ski", "Ski again") };
    expect(sceneryFor(trip)).toEqual(sceneryFor(trip));
  });
});
