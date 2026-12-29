import { describe, expect, it } from "vitest";
import type { Activity, Person } from "@/lib/database.types";
import { isLocked, packingState, undressedPlans } from "./looks";
import type { OutfitView } from "./queries";

const SATURDAY = "2027-01-02";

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
  const piece = (name: string, packed = true) => ({
    name,
    category: "clothing" as const,
    packed,
  });
  const packed = piece("Navy wrap dress");
  const boots = piece("Brown ankle boots");
  const missing = piece("Camel coat", false);

  it("is closed once every piece is packed, and opens when one comes out", () => {
    expect(isLocked({ locked: false, pieces: [packed, boots] })).toBe(true);
    expect(isLocked({ locked: false, pieces: [packed, boots, missing] })).toBe(
      false,
    );
  });

  it("stays open on a look she has only begun, whatever is in the bag", () => {
    for (const pieces of [
      [piece("Camel coat")],
      [packed],
      [piece("White tee"), boots],
    ])
      expect(isLocked({ locked: false, pieces })).toBe(false);
    const whole = [piece("White tee"), piece("Blue jeans"), boots];
    expect(isLocked({ locked: false, pieces: whole })).toBe(true);
  });

  it("stays closed when she closed it, whatever is packed", () => {
    expect(isLocked({ locked: true, pieces: [packed, missing] })).toBe(true);
  });

  it("is open on a look with nothing on yet", () => {
    expect(isLocked({ locked: false, pieces: [] })).toBe(false);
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

  it("leave out plans someone doesn't go to", () => {
    const plans = [
      plan({ title: "Spa", goers: ["ava"] }),
      plan({ title: "Ben: skiing" }),
      dinner,
    ];
    expect(titles(undressedPlans(plans, [], ava, [ava, ben]))).toEqual([
      "Dinner",
      "Spa",
    ]);
    expect(titles(undressedPlans(plans, [], ben, [ava, ben]))).toEqual([
      "Dinner",
      "Ben: skiing",
    ]);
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
