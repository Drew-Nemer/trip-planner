import { describe, expect, it, test } from "vitest";
import { readDestination } from "./areas";
import { isStateOrProvince } from "./regions";
import { townFor, withoutTown } from "./town-for";

describe("a whole state is not a town", () => {
  test.each([
    ["Vermont", "Vermont", "America/New_York"],
    [" vermont ", "Vermont", "America/New_York"],
    ["VT", "Vermont", "America/New_York"],
    ["Vermont, USA", "Vermont", "America/New_York"],
    ["Northern Vermont", "Vermont", "America/New_York"],
    ["West Virginia", "West Virginia", "America/New_York"],
    ["Georgia", "Georgia", "America/New_York"],
    ["Upstate New York", "Upstate New York", "America/New_York"],
    ["Washington State", "Washington State", "America/Los_Angeles"],
    ["British Columbia", "British Columbia", "America/Vancouver"],
    ["Tuscany, Italy", "Tuscany", "Europe/Rome"],
  ])("%s", (typed, name, timezone) => {
    expect(readDestination(typed).area).toMatchObject({ name, timezone });
  });

  test.each([
    "New York",
    "Washington",
    "Quebec",
    "Stowe",
    "California, MD",
  ])("%s is a town", (typed) => expect(readDestination(typed).area).toBeNull());
});

describe("a town and its state", () => {
  test.each([
    ["Stowe, Vermont", "Stowe", "Vermont"],
    ["Stowe Vermont", "Stowe", "Vermont"],
    ["Stowe VT", "Stowe", "VT"],
    ["Lake Placid New York", "Lake Placid", "New York"],
    ["Santa Fe New Mexico", "Santa Fe", "New Mexico"],
    ["Charleston West Virginia", "Charleston", "West Virginia"],
    ["Lisbon, Portugal", "Lisbon", "Portugal"],
  ])("%s", (typed, name, within) => {
    expect(readDestination(typed)).toEqual({ name, within, area: null });
  });

  test.each([
    "Fort Washington",
    "Baja California",
    "Virginia Beach",
    "Paris",
  ])("%s stays whole", (typed) => {
    expect(readDestination(typed)).toMatchObject({ name: typed, within: "" });
  });

  it("knows a state from anything else after the comma", () => {
    expect(isStateOrProvince("vt")).toBe(true);
    expect(isStateOrProvince("Vermont")).toBe(true);
    expect(isStateOrProvince("Portugal")).toBe(false);
    expect(isStateOrProvince("USA")).toBe(false);
  });
});

describe("the town the weather is for", () => {
  const plan = (
    title: string,
    location: string | null = null,
    category: "lodging" | "travel" | "food" = "food",
  ) => ({ title, location, category, status: "booked" as const });

  it("leaves a town as it was typed", () => {
    const plans = [plan("Inn", "1 Main St, Woodstock, VT 05091", "lodging")];
    expect(townFor("Stowe, VT", plans)).toBe("Stowe, VT");
    expect(townFor("Lisbon", plans)).toBe("Lisbon");
  });

  it("takes the town of the stay before that of a plan", () => {
    const dinner = plan("Dinner", "12 Elm St, Burlington, VT 05401");
    const stay = plan("Inn", "700 Hill Road, Stowe, VT 05672", "lodging");
    expect(townFor("Vermont", [dinner, stay])).toBe("Stowe, VT");
    expect(townFor("Vermont", [dinner])).toBe("Burlington, VT");
  });

  test.each([
    ["Mountain inn in Stowe", null],
    ["Mountain inn", "Mountain inn in Stowe"],
    ["Mountain inn", "Mountain Road, Stowe, Vermont 05672"],
    ["Mountain inn", "Stowe, Vermont"],
  ])("reads it from %s, %s", (title, location) => {
    expect(townFor("Vermont", [plan(title, location, "lodging")])).toBe(
      "Stowe, Vermont",
    );
  });

  it("does not take a town elsewhere, or the station on the way", () => {
    const plans = [
      plan("Lunch", "1 Main St, Boston, MA 02108"),
      plan("Train", "Station St, Essex Junction, VT 05452", "travel"),
      plan("Dinner in Vermont"),
    ];
    expect(townFor("Vermont", plans)).toBe("Vermont");
    expect(withoutTown(["Vermont"], plans)).toBe("Vermont");
    expect(withoutTown(["Stowe, VT"], plans)).toBeNull();
  });
});
