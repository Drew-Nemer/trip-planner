import { describe, expect, it } from "vitest";
import { HOW_TOS, TOUR } from "./guides";
import { searchGuides } from "./search";

const everyGuide = [TOUR, ...HOW_TOS];
const find = (typed: string) =>
  searchGuides(typed, everyGuide)?.map((guide) => guide.id);

describe("searching Help", () => {
  it("shows everything until there is something to look for", () => {
    expect(find("")).toBeUndefined();
    expect(find("   ")).toBeUndefined();
    // Half of “How do I pack?”: no word in it says what for.
    expect(find("How do I")).toBeUndefined();
    expect(find("?!")).toBeUndefined();
  });

  it("finds a how-to by the start of a word in its title", () => {
    expect(find("scen")).toEqual(["scenery"]);
    expect(find("SCENERY")).toEqual(["scenery"]);
  });

  // What somebody types who doesn't know the app's own words, and the how-to
  // that has to stand first.
  it.each([
    ["suitcase", "bags"],
    ["luggage", "bags"],
    ["carry-on", "bags"],
    ["carry on", "bags"],
    ["hotel", "stay"],
    ["airbnb", "stay"],
    ["flight", "paste"],
    ["email", "paste"],
    ["booking", "bookings"],
    ["path", "walk-path"],
    ["screenshot", "paste"],
    ["restaurant", "add-plan"],
    ["change time", "move-plan"],
    ["change the time", "move-plan"],
    ["wrong day", "move-plan"],
    ["move dinner to another day", "move-plan"],
    ["reschedule", "move-plan"],
    ["delete", "delete-plan"],
    ["bring back", "delete-plan"],
    ["remove a plan", "delete-plan"],
    ["shoes", "build-outfit"],
    ["clothes", "build-outfit"],
    ["change the color", "change-outfit"],
    ["take an outfit off a plan", "change-outfit"],
    ["dog", "pets"],
    ["wifi", "no-signal"],
    ["wi-fi", "no-signal"],
    ["offline", "no-signal"],
    ["notifications", "reminders"],
    ["share", "invite"],
    ["directions", "back-to-stay"],
    ["to do", "todos"],
    ["to-do list", "todos"],
    ["errands", "todos"],
    ["hair", "looks-like"],
    ["avatar", "looks-like"],
    ["background", "scenery"],
    ["google calendar", "calendar"],
    ["souvenirs", "repack"],
    ["forgot", "check-out"],
    ["rename an item", "swipe-to-pack"],
    ["idea", "ideas"],
    ["tutorial", "tour"],
  ])("“%s” finds %s first", (typed, id) => {
    expect(find(typed)?.[0]).toBe(id);
  });

  it("understands a whole question", () => {
    expect(find("How do I invite my boyfriend?")?.[0]).toBe("invite");
    expect(find("where can I see my booking number")?.[0]).toBe("bookings");
    expect(find("what should I pack")?.slice(0, 3)).toContain("what-to-bring");
  });

  it("takes a word with another ending", () => {
    expect(find("bag")?.[0]).toBe("bags");
    expect(find("bags")?.[0]).toBe("bags");
    expect(find("moving a plan")?.[0]).toBe("move-plan");
    expect(find("packed")?.[0]).toBe("hide-packed");
  });

  it("lists only what fits the most words", () => {
    const both = find("move outfit") ?? [];
    expect(both[0]).toBe("move-look");
    expect(both).not.toContain("move-plan");
    // One word nobody knows doesn't hide what the other one finds.
    expect(find("zebra suitcase")).toEqual(find("suitcase"));
  });

  it("leaves out what only mentions the word in the line under its title", () => {
    // “One at a time, in the place you’ll wear it”, and the like.
    expect(find("change the time")).not.toContain("bags");
    expect(find("time")).not.toContain("bags");
  });

  it("looks inside the steps only when nothing else fits", () => {
    expect(find("padlock")).toEqual(["lock-look"]);
    // “Bag” stands in many steps, and those aren't about bags.
    expect(find("bag")).not.toContain("open-plan");
  });

  it("finds nothing for a word that is nowhere", () => {
    expect(find("zebra")).toEqual([]);
  });

  it("stays short enough to read", () => {
    for (const typed of ["suitcase", "hotel", "outfit", "flight", "dog"]) {
      expect(find(typed)?.length, typed).toBeLessThanOrEqual(12);
    }
  });
});
