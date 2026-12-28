import { describe, expect, it } from "vitest";
import type { Activity, Person } from "@/lib/database.types";
import {
  inTripOrder,
  isLocked,
  packingState,
  undressedPlans,
  wornFor,
} from "./looks";
import type { OutfitView } from "./queries";

const FRIDAY = "2027-01-01";
const SATURDAY = "2027-01-02";
const SUNDAY = "2027-01-03";

const ava = { id: "ava", name: "Ava" } as Person;
const ben = { id: "ben", name: "Ben" } as Person;

function plan(over: Partial<Activity>): Activity {
  return {
    id: over.title ?? "plan",
    title: "Dinner",
    category: "food",
    day: SATURDAY,
    start_time: null,
    end_time: null,
    end_day: null,
    status: "planned",
    ...over,
  } as Activity;
}

function outfit(over: Partial<OutfitView>): OutfitView {
  return {
    id: over.name ?? "outfit",
    name: "Look",
    own_name: over.name ?? "Look",
    person_id: null,
    day: null,
    time_of_day: null,
    pieces: [],
    plans: [],
    ...over,
  } as OutfitView;
}

const pieces = (...packed: boolean[]) =>
  packed.map((is) => ({ packed: is })) as OutfitView["pieces"];

describe("what is left to pack for a look", () => {
  it("counts the pieces not in a bag yet", () => {
    expect(packingState({ pieces: pieces(true, false, false) })).toMatchObject({
      left: 2,
      text: "2 to pack",
    });
  });

  it("is packed once every piece is", () => {
    expect(packingState({ pieces: pieces(true, true) }).text).toBe("Packed");
  });

  it("never calls a look with no pieces packed", () => {
    expect(packingState({ pieces: [] }).text).toBe("No pieces yet");
  });
});

describe("the lock on a look", () => {
  const packed = { packed: true };
  const missing = { packed: false };

  it("is closed once every piece is packed, and opens when one comes out", () => {
    expect(isLocked({ locked: false, pieces: [packed, packed] })).toBe(true);
    expect(isLocked({ locked: false, pieces: [packed, missing] })).toBe(false);
  });

  it("stays closed when she closed it, whatever is packed", () => {
    expect(isLocked({ locked: true, pieces: [packed, missing] })).toBe(true);
  });

  it("is open on a look with nothing on yet", () => {
    expect(isLocked({ locked: false, pieces: [] })).toBe(false);
  });
});

describe("the order looks are shown in", () => {
  it("follows the plans, then the day given, then the undated", () => {
    const looks = [
      outfit({ name: "undated" }),
      outfit({ name: "sunday", plans: [plan({ day: SUNDAY })] }),
      outfit({ name: "saturday evening", day: SATURDAY }),
      outfit({
        name: "saturday noon",
        plans: [plan({ day: SATURDAY, start_time: "12:00:00" })],
      }),
      outfit({ name: "friday", day: FRIDAY }),
    ];
    expect(inTripOrder(looks).map(({ name }) => name)).toEqual([
      "friday",
      "saturday noon",
      "saturday evening",
      "sunday",
      "undated",
    ]);
  });
});

describe("what a look is for", () => {
  it("names its first plan and counts the others", () => {
    const look = outfit({
      plans: [plan({ title: "Skiing" }), plan({ title: "Lunch" })],
    });
    expect(wornFor(look)).toEqual({ text: "Sat · Skiing", more: 1 });
  });

  it("does not repeat the plan it is already called by", () => {
    const look = outfit({
      own_name: null,
      plans: [plan({ title: "Skiing" })],
    });
    expect(wornFor(look)).toEqual({ text: "Sat", more: 0 });
  });

  it("is nothing for a look with no plan and no day", () => {
    expect(wornFor(outfit({}))).toBeNull();
  });
});

describe("plans with nothing chosen", () => {
  const dinner = plan({ title: "Dinner", start_time: "19:00:00" });
  const skiing = plan({
    title: "Skiing",
    category: "activity",
    start_time: "09:00:00",
  });
  const titles = (plans: Activity[]) => plans.map(({ title }) => title);

  it("are the ones no look of that person covers, in trip order", () => {
    const looks = [outfit({ person_id: "ben", plans: [dinner] })];
    const plans = [dinner, skiing];
    expect(titles(undressedPlans(plans, looks, ava, [ava, ben]))).toEqual([
      "Skiing",
      "Dinner",
    ]);
    expect(titles(undressedPlans(plans, looks, ben, [ava, ben]))).toEqual([
      "Skiing",
    ]);
  });

  it("are covered by a look that is nobody's, or whose owner has left", () => {
    for (const person_id of [null, "someone who left"]) {
      const looks = [outfit({ person_id, plans: [dinner] })];
      expect(undressedPlans([dinner], looks, ava, [ava, ben])).toEqual([]);
    }
  });

  it("leave out maybes, skipped plans and plans that need no outfit", () => {
    const plans = [
      plan({ title: "Spa", status: "idea" }),
      plan({ title: "Sledding", status: "skipped" }),
      plan({ title: "Wake up", category: "downtime" }),
    ];
    expect(undressedPlans(plans, [], ava, [ava])).toEqual([]);
  });
});
