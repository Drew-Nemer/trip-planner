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

  it("draws snow where it lies, before there are any plans", () => {
    const vermont = { places: ["Vermont"], plans: [] };
    expect(sceneryFor({ ...vermont, snow: "lies" })[0]).toBe("snowy-mountains");
    expect(sceneryFor({ ...vermont, snow: "never" })[0]).toBe("countryside");
  });

  it("draws the beach, the city and the lake", () => {
    expect(
      sceneryFor({ places: ["Miami Beach"], plans: plans("Dinner") })[0],
    ).toBe("beach");
    expect(
      sceneryFor({ places: ["Our city trip"], plans: plans("Museum") })[0],
    ).toBe("city");
    expect(
      sceneryFor({ places: ["Tahoe"], plans: plans("Kayak", "Lake house") }),
    ).toEqual(["lake", "forest", "countryside"]);
  });

  it("puts snow on a city only when a plan mentions it", () => {
    const places = ["Quebec City"];
    expect(sceneryFor({ places, plans: plans("Museum") })[0]).toBe("old-town");
    expect(
      sceneryFor({ places, plans: plans("Museum", "Ice skating") }),
    ).toEqual(["snowy-city", "old-town", "city", "countryside"]);
  });

  it("picks the kind of city that comes closest, then the skyline", () => {
    const first = (place: string, ...titles: string[]) =>
      sceneryFor({ places: [place], plans: plans(...titles) })[0];
    expect(
      sceneryFor({ places: ["Boston weekend"], plans: plans("Dinner") }),
    ).toEqual(["brownstones", "city", "countryside"]);
    expect(first("Rome")).toBe("old-town");
    expect(first("Seattle", "Museum")).toBe("harbor-city");
    expect(first("New York", "Broadway show")).toBe("downtown");
    expect(first("Montréal", "Café")).toBe("brownstones");
    // Nothing says which kind of city, so it stays the skyline.
    expect(first("City weekend", "Museum")).toBe("city");
  });

  it("reads the kind of city from the plans when the name is not known", () => {
    const places = ["City break"];
    expect(
      sceneryFor({ places, plans: plans("Cathedral", "Castle tour") })[0],
    ).toBe("old-town");
    expect(
      sceneryFor({ places, plans: plans("Harbor walk", "Ferry") })[0],
    ).toBe("harbor-city");
  });

  it("does not let one plan change what a city looks like", () => {
    expect(
      sceneryFor({ places: ["Rome"], plans: plans("Ferry", "Dinner") })[0],
    ).toBe("old-town");
  });

  it("keeps a ski trip in the mountains when it starts in a city", () => {
    expect(
      sceneryFor({ places: ["Vermont", "Boston"], plans: plans("Ski") })[0],
    ).toBe("snowy-mountains");
    expect(sceneryFor({ places: ["Park City"], plans: [] })[0]).toBe(
      "mountains",
    );
  });

  it("does not take a train to a city for a trip to it", () => {
    expect(
      sceneryFor({ places: ["Vermont"], plans: plans("Train to Boston") }),
    ).toEqual(["countryside"]);
    expect(sceneryFor({ places: ["Salt Lake City"], plans: [] })[0]).toBe(
      "city",
    );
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

  it("draws snow where it lies, though the plans do not speak of it", () => {
    expect(
      sceneryFor({ places: [], plans: plans("Forest walk"), snow: "lies" })[0],
    ).toBe("snowy-forest");
  });

  it("is white where snow lies, though the place says no more than its name", () => {
    const of = { places: ["Vermont"], plans: plans("Dinner") };
    expect(sceneryFor({ ...of, snow: "lies" })[0]).toBe("snowy-mountains");
    expect(sceneryFor(of)).toEqual(["countryside"]);
    // A plan by itself still lies in the scenery of its trip.
    expect(
      sceneryFor({ places: [], plans: plans("Dinner"), snow: "lies" }),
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
