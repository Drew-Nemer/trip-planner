import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { directionsLink, mapLink, mapQuery, placeQuery } from "./maps";

const plan = (
  title: string,
  category: Activity["category"] = "food",
  location: string | null = null,
) => ({ title, category, location });

describe("mapQuery", () => {
  it("uses a full address as typed", () => {
    expect(
      mapQuery(plan("Dinner", "food", "25 Main St, Stowe, VT"), "Stowe, VT"),
    ).toBe("25 Main St, Stowe, VT");
  });

  it("adds the town to an address that names none", () => {
    expect(mapQuery(plan("Dinner", "food", "25 Main St"), "Stowe, VT")).toBe(
      "25 Main St, Stowe, VT",
    );
  });

  it("looks a plan with no address up by name in that day's town", () => {
    expect(mapQuery(plan("Dinner at Harrison's?"), "Stowe, VT")).toBe(
      "Harrison's, Stowe, VT",
    );
    expect(
      mapQuery(plan("Check in at the Green Mountain Inn", "lodging"), "Stowe"),
    ).toBe("Green Mountain Inn, Stowe");
  });

  it("has nothing to look up for travel, rest, or a trip with no town", () => {
    expect(mapQuery(plan("Drive up", "travel"), "Stowe")).toBeNull();
    expect(mapQuery(plan("Nap", "downtime"), "Stowe")).toBeNull();
    expect(mapQuery(plan("Dinner at Harrison's"))).toBeNull();
  });
});

describe("map links", () => {
  it("open Google Maps with the text safely encoded", () => {
    expect(mapLink("Harrison's, Stowe & more")).toBe(
      "https://www.google.com/maps/search/?api=1&query=Harrison%27s%2C+Stowe+%26+more",
    );
    expect(directionsLink("A St", "B Ave", "drive")).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=B+Ave&origin=A+St&travelmode=driving",
    );
  });

  it("ask Google Maps for the way they are going", () => {
    const mode = (way: Parameters<typeof directionsLink>[2]) =>
      new URL(directionsLink(null, "B Ave", way)).searchParams.get(
        "travelmode",
      );
    expect(mode("walk")).toBe("walking");
    expect(mode("train")).toBe("transit");
    expect(mode("ride")).toBe("driving");
    expect(mode("plane")).toBeNull();
    expect(directionsLink(null, "B Ave", "walk")).not.toContain("origin");
  });
});

describe("placeQuery", () => {
  it("looks up an address, a stay, or a title that names where", () => {
    expect(placeQuery(plan("Dinner", "food", "25 Main St"), "Stowe, VT")).toBe(
      "25 Main St, Stowe, VT",
    );
    expect(
      placeQuery(plan("Check in at Field Guide Lodge", "lodging"), "Stowe, VT"),
    ).toBe("Field Guide Lodge, Stowe, VT");
    expect(placeQuery(plan("Dinner at Hen of the Wood?"), "Stowe, VT")).toBe(
      "Hen of the Wood, Stowe, VT",
    );
    expect(
      placeQuery(plan("Skiing @ the Spruce Peak lifts", "activity"), "Stowe"),
    ).toBe("Spruce Peak lifts, Stowe");
  });

  it("does not guess a place for a plan that names none", () => {
    expect(placeQuery(plan("Dinner"), "Stowe, VT")).toBeNull();
    expect(placeQuery(plan("Movie night", "activity"), "Stowe, VT")).toBeNull();
    expect(placeQuery(plan("Dinner at Hen of the Wood"))).toBeNull();
  });

  it("does not take a time or a kind of place for a name", () => {
    expect(placeQuery(plan("Spa at 4", "activity"), "Stowe, VT")).toBeNull();
    expect(placeQuery(plan("Drinks at 9:30pm"), "Stowe, VT")).toBeNull();
    expect(placeQuery(plan("Lunch at the lodge"), "Stowe, VT")).toBeNull();
    expect(
      placeQuery(plan("Photos at the covered bridge", "photo"), "Stowe"),
    ).toBeNull();
    expect(placeQuery(plan("Lunch at the Lodge at Spruce Peak"), "Stowe")).toBe(
      "Lodge at Spruce Peak, Stowe",
    );
  });

  it("does not guess which hotel, when a stay has no name yet", () => {
    for (const title of [
      "Hotel",
      "Check in",
      "Check in at the hotel",
      "check into our hotel",
      "Hotel check-in",
      "Stay at the lodge",
      "Our Airbnb",
      "Place to stay",
      "Hotel in Stowe, VT",
    ]) {
      expect(placeQuery(plan(title, "lodging"), "Stowe, VT"), title).toBeNull();
    }
    expect(
      placeQuery(plan("The Lodge at Spruce Peak", "lodging"), "Stowe"),
    ).toBe("The Lodge at Spruce Peak, Stowe");
    expect(placeQuery(plan("Stay Pineapple", "lodging"), "Boston, MA")).toBe(
      "Stay Pineapple, Boston, MA",
    );
    expect(
      placeQuery(plan("Hotel", "lodging", "25 Main St"), "Stowe, VT"),
    ).toBe("25 Main St, Stowe, VT");
  });

  it("takes the town from the name when it says one", () => {
    const museum = plan("Shelburne Museum in Shelburne, VT", "activity");
    expect(placeQuery(museum)).toBe("Shelburne Museum, Shelburne, VT");
    expect(placeQuery(museum, "Stowe, VT")).toBe(
      "Shelburne Museum, Shelburne, VT",
    );
    expect(mapQuery(museum, "Stowe, VT")).toBe(
      "Shelburne Museum, Shelburne, VT",
    );
    expect(
      placeQuery(plan("Dinner at Hen of the Wood in Burlington, VT"), "Stowe"),
    ).toBe("Hen of the Wood, Burlington, VT");
    expect(placeQuery(plan("Musée d’Orsay in Paris, France", "activity"))).toBe(
      "Musée d’Orsay, Paris, France",
    );
    expect(
      placeQuery(plan("Ben & Jerry’s Factory in Waterbury, Vermont")),
    ).toBe("Ben & Jerry’s Factory, Waterbury, Vermont");
  });

  it("still does not guess when only the town is named", () => {
    expect(placeQuery(plan("Dinner in Stowe, VT"))).toBeNull();
    expect(placeQuery(plan("Ice skating in Stowe, VT", "activity"))).toBeNull();
    expect(placeQuery(plan("Lunch at the lodge in Stowe, VT"))).toBeNull();
    expect(placeQuery(plan("Breakfast in bed, slow start"))).toBeNull();
  });
});
