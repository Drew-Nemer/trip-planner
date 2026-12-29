import { describe, expect, it } from "vitest";
import {
  dinner,
  FRI,
  lodge,
  plan,
  SAT,
  SUN,
} from "@/features/itinerary/test-plans";
import type { ActivityCategory } from "@/lib/database.types";
import { awayWords, isNamed, placesOnTrip, placeWanted } from "./suggest";

const wanted = (title: string, category: ActivityCategory = "activity") => {
  const found = placeWanted({ title, category });
  if (!found) return null;
  return "name" in found ? found.name : `any ${found.kind.key}`;
};

describe("what to look for", () => {
  it("knows the kind of place a plan needs", () => {
    expect(wanted("Ski lesson")).toBe("any ski");
    expect(wanted("ski lesson")).toBe("any ski");
    expect(wanted("Ski Lesson")).toBe("any ski");
    expect(wanted("Return skis")).toBe("any ski-rental");
    expect(wanted("Ice skating")).toBe("any skate");
    expect(wanted("Couples massage")).toBe("any spa");
    expect(wanted("Wine tasting", "food")).toBe("any winery");
    expect(wanted("Après ski drinks", "food")).toBe("any drinks");
    expect(wanted("Dinner", "food")).toBe("any meal");
  });

  it("looks for the place itself when it is named", () => {
    expect(wanted("Dinner at Doc Ponds", "food")).toBe("Doc Ponds");
    expect(wanted("dinner at doc ponds", "food")).toBe("doc ponds");
    expect(wanted("Shelburne Museum")).toBe("Shelburne Museum");
    expect(wanted("Hen of the Wood", "food")).toBe("Hen of the Wood");
    expect(wanted("Hotel Topnotch", "lodging")).toBe("Hotel Topnotch");
    expect(wanted("Ski lesson at Spruce Peak")).toBe("Spruce Peak");
  });

  it("looks for nothing when the name says nothing of a place", () => {
    expect(wanted("Call Mom")).toBe(null);
    expect(wanted("Meet Nora Reed")).toBe(null);
    expect(wanted("Naptime")).toBe(null);
    expect(wanted("Movie night", "downtime")).toBe(null);
    expect(wanted("Hotel", "lodging")).toBe(null);
    expect(wanted("Check out", "lodging")).toBe(null);
    expect(wanted("Train to Boston", "travel")).toBe(null);
    expect(wanted("Back to the hotel", "downtime")).toBe(null);
    expect(wanted("Spa at 4")).toBe("any spa");
  });
});

describe("places the trip knows", () => {
  const at = (title: string, category: ActivityCategory = "activity") => ({
    title,
    category,
    day: SAT,
    at: null,
  });
  const plans = [
    lodge({
      title: "Pine Resort",
      location: "1 Pine Way, Westford",
      end_day: SUN,
    }),
    plan({ title: "Skiing", day: FRI, location: "Snow Peak, 9 Hill Rd" }),
    dinner({ title: "Lunch", day: FRI, location: "Doc's, 4 Main St" }),
  ];

  it("offers where they ski already for a ski lesson", () => {
    expect(placesOnTrip(at("Ski lesson"), plans)).toEqual([
      {
        name: "Snow Peak",
        detail: "Where Skiing is",
        pick: {
          choice: { goes_to: null, location: "Snow Peak, 9 Hill Rd" },
          says: "Snow Peak, 9 Hill Rd",
        },
        // Its picture stands in the list.
        plan: {
          title: "Skiing",
          category: "activity",
          location: "Snow Peak, 9 Hill Rd",
        },
      },
    ]);
  });

  it("offers the hotel for what a hotel has, and never a flat", () => {
    const [own] = placesOnTrip(at("Massage"), plans);
    expect(own.name).toBe("Pine Resort");
    expect(own.pick.choice).toEqual({ goes_to: "stay", location: null });
    const flat = lodge({ title: "Our Airbnb", end_day: SUN });
    expect(placesOnTrip(at("Massage"), [flat])).toEqual([]);
  });

  it("knows a place by its name", () => {
    const names = (title: string) =>
      placesOnTrip(at(title), plans).map(({ name }) => name);
    expect(names("Lesson at Snow Peak")).toEqual(["Snow Peak"]);
    expect(names("Spa at Pine")).toEqual(["Pine Resort"]);
  });

  it("does not offer lunch's table for dinner", () => {
    expect(placesOnTrip(at("Dinner", "food"), plans)).toEqual([]);
  });
});

it("takes only a place that has the name", () => {
  expect(isNamed("Topnotch Resort", "Hotel Topnotch")).toBe(true);
  expect(isNamed("Doc Ponds", "doc pond")).toBe(true);
  expect(isNamed("Doctor's Office", "Doc Ponds")).toBe(false);
  expect(isNamed("Grand Hotel", "Hotel Topnotch")).toBe(false);
});

it("says how far it is without sounding measured", () => {
  expect(awayWords(0.8, "Pine Lodge")).toBe("Less than a mile from Pine Lodge");
  expect(awayWords(1.9, "Pine Lodge")).toBe("About 1 mile from Pine Lodge");
  expect(awayWords(8, "Pine Lodge")).toBe("About 5 miles from Pine Lodge");
});
