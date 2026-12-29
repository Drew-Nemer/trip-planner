import { describe, expect, it } from "vitest";
import {
  dinner,
  FRI,
  lodge,
  MON,
  plan,
  SAT,
  SUN,
} from "@/features/itinerary/test-plans";
import { knownPlaces, readPlace } from "./known";

const HOME = "1 Elm Row, Midtown";

describe("places to pick without typing", () => {
  it("offers that night's stay, home, then what was used, nearest first", () => {
    const plans = [
      lodge({ location: "1 Pine Way, Westford", end_day: SUN }),
      lodge({ title: "New Inn", location: "3 New Road", day: SUN }),
      plan({ title: "Museum", day: FRI, location: "Snow Museum, 4 Hill St" }),
      dinner({ title: "Dinner", day: SUN, location: "55 Main St, Westford" }),
      // The same address once more, typed another way.
      plan({ title: "Lunch", day: SUN, location: "55 main st,  westford" }),
    ];
    const names = (day: string) =>
      knownPlaces(plans, day, HOME).map(({ name }) => name);
    expect(names(SAT)[0]).toBe("Pine Lodge");
    expect(names(SUN)).toEqual([
      "New Inn",
      "Home",
      "Dinner",
      "Pine Lodge",
      "Snow Museum",
    ]);
  });

  it("points to the stay and home, and copies any other address", () => {
    const [stay, home, used] = knownPlaces(
      [lodge(), dinner({ location: "Hen House, 55 Main St" })],
      SAT,
      HOME,
    );
    expect(stay.choice).toEqual({ goes_to: "stay", location: null });
    expect(home.choice).toEqual({ goes_to: "home", location: null });
    expect(used).toMatchObject({
      name: "Hen House",
      detail: "55 Main St",
      choice: { goes_to: null, location: "Hen House, 55 Main St" },
    });
  });

  it("does not offer a plan its own place, nor one that has none", () => {
    const stay = lodge();
    expect(knownPlaces([stay], SAT, null, stay.id)).toEqual([]);
    const nap = plan({ title: "Nap", goes_to: "stay" });
    expect(knownPlaces([nap], MON, null)).toEqual([]);
  });
});

describe("a place in words", () => {
  it.each([
    ["back to the hotel", "stay", true],
    ["Back to hotel", "stay", true],
    ["Go back to our cabin", "stay", true],
    ["return to the lodge", "stay", true],
    ["back to where we’re staying", "stay", true],
    ["the lodge", "stay", false],
    ["Nap at the hotel", "stay", false],
    ["taxi to the hotel", "stay", false],
    ["home", "home", true],
    ["return home", "home", true],
    ["Back home", "home", true],
    ["go home", "home", true],
    ["Dinner at home", "home", false],
  ] as const)("reads %s", (words, goes_to, back) => {
    expect(readPlace(words)).toEqual({ goes_to, back });
  });

  it.each([
    "Dinner at Hen of the Wood",
    "Check in at the lodge",
    "Back to the Fieldstone Lodge",
    "Drinks at the hotel bar",
    "Home Depot",
    "back to school shopping",
    "Hotel",
    "back",
  ])("leaves %s alone", (words) => {
    if (words === "Hotel") return expect(readPlace(words)?.back).toBe(false);
    expect(readPlace(words)).toBeNull();
  });
});
