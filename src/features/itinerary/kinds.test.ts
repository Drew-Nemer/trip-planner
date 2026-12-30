import { describe, expect, it } from "vitest";
import type { ActivityCategory } from "@/lib/database.types";
import {
  asMaybe,
  isMoment,
  isReturn,
  planKind,
  returnsTo,
  wantsOutfit,
} from "./kinds";

const kind = (title: string, category: ActivityCategory) =>
  planKind({ title, category });

describe("planKind", () => {
  it("never asks for an outfit to wake up, get ready, sleep or pack", () => {
    for (const title of [
      "Wake up",
      "Get ready",
      "Shower and hair",
      "Sleep",
      "Bedtime",
      "Pack",
      "Repack for the train",
    ]) {
      expect(kind(title, "downtime").outfit, title).toBe("never");
    }
  });

  it("never asks for an outfit to check in", () => {
    expect(kind("Check in at Field Guide Lodge", "lodging").outfit).toBe(
      "never",
    );
  });

  it("allows an outfit for travel and time in, without missing one", () => {
    expect(kind("Train to Waterbury", "travel").outfit).toBe("optional");
    expect(kind("Relax by the fire", "downtime").outfit).toBe("optional");
    expect(wantsOutfit({ title: "Train home", category: "travel" })).toBe(
      false,
    );
  });

  it("wants an outfit for meals, things to do and photos", () => {
    expect(wantsOutfit({ title: "Dinner", category: "food" })).toBe(true);
    expect(wantsOutfit({ title: "Ski day", category: "activity" })).toBe(true);
    expect(wantsOutfit({ title: "Horse ranch", category: "photo" })).toBe(true);
  });

  it("names the way of travelling", () => {
    expect(kind("Train to Waterbury", "travel").label).toBe("Train");
    expect(kind("Flight to Burlington", "travel").label).toBe("Flight");
    expect(kind("Shuttle to the mountain", "travel").label).toBe("Shuttle");
    expect(kind("Bus to Boston", "travel").label).toBe("Bus");
    expect(kind("Uber to dinner", "travel").label).toBe("Ride");
    expect(kind("Head home", "travel").label).toBe("Travel");
  });

  it("reads the finer kind only within the plan's own category", () => {
    expect(kind("Coffee at Black Cap", "food").label).toBe("Café");
    expect(kind("Train to the coffee festival", "travel").label).toBe("Train");
    expect(kind("Ski at Stowe Mountain Resort", "activity").label).toBe("Snow");
    expect(kind("Snowmobiling at dusk", "activity").label).toBe("Snow");
    expect(kind("Horse riding", "activity").label).toBe("Outdoors");
    expect(kind("Dinner at the ski lodge", "food").label).toBe("Food");
    expect(kind("Unpacking the history of Stowe", "food").outfit).toBe(
      "wanted",
    );
  });
});

describe("the way back", () => {
  it("knows a trip back to the stay by its name", () => {
    for (const title of [
      "Back to Field Guide Lodge",
      "Back to the lodge",
      "Return to the hotel",
      "Head back",
    ]) {
      expect(isReturn({ title, category: "travel" }), title).toBe(true);
    }
    expect(isReturn({ title: "Backcountry tour", category: "activity" })).toBe(
      false,
    );
    expect(isReturn({ title: "Dinner at Back Bay", category: "food" })).toBe(
      false,
    );
  });

  it("shows it as the way back, and a named ride by the ride", () => {
    expect(kind("Back to Field Guide Lodge", "travel").label).toBe("Way back");
    expect(kind("Shuttle back to the lodge", "travel").label).toBe("Shuttle");
    expect(kind("Back to Field Guide Lodge", "travel").outfit).toBe("optional");
  });

  it("names where it ends", () => {
    expect(returnsTo("Back to the Field Guide Lodge")).toBe(
      "Field Guide Lodge",
    );
    expect(returnsTo("Back to Trapp Family Lodge")).toBe("Trapp Family Lodge");
  });
});

describe("moments", () => {
  const plan = (
    title: string,
    category: ActivityCategory,
    end_time: string | null = null,
  ) => ({ title, category, end_time });

  it("counts getting up, lights out, getting ready and packing as a point in the day", () => {
    expect(isMoment(plan("Wake up", "downtime"))).toBe(true);
    expect(isMoment(plan("Get up", "other"))).toBe(true);
    expect(isMoment(plan("Lights out", "downtime"))).toBe(true);
    expect(isMoment(plan("Get ready", "downtime"))).toBe(true);
    expect(isMoment(plan("Pack", "downtime"))).toBe(true);
  });

  it("asks once about a maybe, also when the question mark was typed", () => {
    expect(asMaybe("Ice skating")).toBe("Ice skating?");
    expect(asMaybe("Taxi home?")).toBe("Taxi home?");
  });

  it("counts a stay as two moments, check-in and check-out", () => {
    expect(isMoment(plan("Fieldstone Lodge", "lodging", "11:00"))).toBe(true);
    expect(kind("Fieldstone Lodge", "lodging").moment).toBe(true);
  });

  it("lets anything that was given an end time last", () => {
    expect(isMoment(plan("Nap", "downtime", "15:00"))).toBe(false);
    expect(isMoment(plan("Get ready", "downtime", "19:00"))).toBe(false);
  });

  it("leaves things that take time as they are", () => {
    for (const [title, category] of [
      ["Dinner at the inn", "food"],
      ["Afternoon in", "downtime"],
      ["Train to Waterbury", "travel"],
      ["Ski day", "activity"],
    ] as const) {
      expect(isMoment(plan(title, category)), title).toBe(false);
    }
  });
});
