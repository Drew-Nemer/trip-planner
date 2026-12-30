import { describe, expect, it } from "vitest";
import { guessActivityCategory } from "@/features/itinerary/quick-add";
import { isHalfSaid, setAside, shorten } from "./shorten";

const short = (said: string) => {
  const { title, category, asides } = shorten(
    said,
    guessActivityCategory(said),
  );
  return [title, category, ...asides];
};

describe("a name that is one already", () => {
  it.each([
    "Go Skate Boston",
    "Take the dog to the vet",
    "Get the car",
    "Get gas",
    "Dinner at Hen of the Wood",
    "Ice skating",
    "Take a break",
    "Let's Eat",
    "Night market",
    "Visit Jenna",
    "Watch the kids",
    "Meet Jenna at the lodge",
    "Pick up rental skis",
    "See if the shop is open",
    "Explore the town",
    "Check out",
    "Hair and makeup",
  ])("%s stays as it was typed", (said) => {
    expect(setAside(said)).toEqual({ line: said, asides: [], arrives: null });
    expect(short(said)).toEqual([said, guessActivityCategory(said)]);
  });
});

describe("a sentence as a name", () => {
  it.each([
    ["Go horse riding", ["Horse riding", "activity"]],
    ["Take the ferry to Burlington", ["Ferry to Burlington", "travel"]],
    ["Checking into Pine Lodge", ["Pine Lodge", "lodging"]],
    ["Check into The Marlowe", ["The Marlowe", "lodging"]],
    ["Stop at Doc Ponds for lunch", ["Lunch at Doc Ponds", "food"]],
    ["Go back to the hotel to rest", ["Back to the hotel", "travel", "rest"]],
    ["Take cute pictures", ["Cute photos", "photo"]],
    [
      "Meet up with Jenna and Mike for drinks at the Matterhorn",
      ["Drinks at the Matterhorn", "food", "with Jenna and Mike"],
    ],
    ["Dinner reservations at Harrison's", ["Dinner at Harrison's", "food"]],
  ])("%s", (said, expected) => {
    expect(short(said)).toEqual(expected);
  });

  it("loses nothing when it has to be cut", () => {
    const said =
      "Walk along the river past the old mill and the covered bridge up to the lookout";
    const [title, , ...asides] = short(said);
    expect(title.length).toBeLessThanOrEqual(48);
    expect(said.startsWith(title)).toBe(true);
    expect(asides.join(" ")).toContain("lookout");
  });
});

describe("the standard parts of a trip", () => {
  it.each([
    ["Go to bed", ["Sleep", "downtime"]],
    ["Lights out", ["Sleep", "downtime"]],
    ["Sleep in", ["Sleep in", "downtime"]],
    ["Pack up everything", ["Packing", "downtime"]],
    ["Finish packing", ["Packing", "downtime"]],
    ["Pack up the car", ["Pack up the car", "downtime"]],
    ["Check in at the hotel", ["Check in", "lodging"]],
    ["Checkout", ["Check out", "lodging"]],
    ["Check out of Pine Lodge", ["Check out", "lodging", "Pine Lodge"]],
    ["Get ready for dinner", ["Get ready for dinner", "downtime"]],
    ["Head home", ["Travel home", "travel"]],
    ["Fly home", ["Flight home", "travel"]],
    ["Leave for Dorset", ["Travel to Dorset", "travel"]],
    ["Go to the airport", ["Travel to the airport", "travel"]],
    ["Get waffles", ["Waffles", "food"]],
  ])("%s", (said, expected) => {
    expect(short(said)).toEqual(expected);
  });
});

describe("what it is, then where", () => {
  it.each([
    ["Visit the cheese factory", "Cheese factory"],
    ["Visit the Statue of Liberty", "The Statue of Liberty"],
    ["Watch the fireworks", "Fireworks"],
    ["See the ice castles", "Ice castles"],
    ["Go to Tony's Pizza", "Tony's Pizza"],
    ["Try the new ramen place for dinner", "Dinner at the new ramen place"],
    ["Listen to live music at the tavern", "Live music at the tavern"],
    ["Relax in the hot tub", "Hot tub"],
    ["Play board games", "Board games"],
    ["Go on a sleigh ride", "Sleigh ride"],
    ["Try snowshoeing", "Snowshoeing"],
  ])("%s", (said, title) => {
    expect(short(said)[0]).toBe(title);
  });

  it("is a visit and no place to sleep", () => {
    expect(short("Check out the old mill")).toEqual(["Old mill", "activity"]);
    expect(short("Visit Pine Lodge")).toEqual(["Pine Lodge", "activity"]);
  });

  it("calls a meal by its hour", () => {
    const at = (hour: number | null) =>
      shorten("Eat at The Barn", "food", hour && hour * 60).title;
    expect([at(8), at(13), at(19), at(null)]).toEqual([
      "Breakfast at The Barn",
      "Lunch at The Barn",
      "Dinner at The Barn",
      "Meal at The Barn",
    ]);
  });
});

describe("what is said beside a plan", () => {
  it("keeps an hour in it from being the plan's", () => {
    expect(setAside("Get skis before they close at 6")).toMatchObject({
      line: "Get skis",
      asides: ["before they close at 6"],
    });
    expect(setAside("Hike if it's sunny at 2").line).toBe("Hike at 2");
    expect(
      setAside("Spa at 3 and I need to be there 15 minutes early").line,
    ).toBe("Spa at 3");
  });

  it("knows an arrival from a start", () => {
    expect(setAside("Bus to Dorset and arrive at 2:40 PM")).toEqual({
      line: "Bus to Dorset",
      asides: ["Arrives at 2:40 PM"],
      arrives: "2:40 PM",
    });
    // With a start as well, it is how long it takes.
    expect(setAside("Train at 2pm arrives at 6").arrives).toBeNull();
  });
});

it("knows a sentence that was sent too early", () => {
  for (const said of ["Take", "take ", "Go to", "We", "Get", "Take the"]) {
    expect(isHalfSaid(said)).toBe(true);
  }
  for (const said of ["Spa", "Ski", "Brunch", "Museum", "Take photos"]) {
    expect(isHalfSaid(said)).toBe(false);
  }
});
