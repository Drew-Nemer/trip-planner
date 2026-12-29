import { describe, expect, it } from "vitest";
import type { KnownPlace } from "@/features/places/known";
import type { PickedPlace } from "@/features/places/use-places";
import { type Picks, readDraft } from "./draft";
import { hasOnePlace, placeInName, placeName } from "./where";

const around = {
  days: ["2027-01-01", "2027-01-02"],
  near: "2027-01-01",
  today: null,
};
const draft = (text: string, picks: Picks = {}) =>
  readDraft(text, picks, around);
const lodge: KnownPlace = {
  kind: "stay",
  name: "Pine Lodge",
  detail: null,
  choice: { goes_to: "stay", location: null },
};
const ponds: PickedPlace = {
  choice: { goes_to: null, location: "Doc Ponds, 294 Mountain Rd, Stowe" },
  says: "Doc Ponds, 294 Mountain Rd, Stowe",
};
const atLodge: PickedPlace = { choice: lodge.choice, says: "Pine Lodge" };

describe("where a plan is", () => {
  it("is what was picked, and else what the words say", () => {
    const says = (text: string, picks?: Picks) =>
      placeName(draft(text, picks), [lodge]);
    expect(says("Dinner")).toBeNull();
    expect(says("Dinner", { place: ponds })).toBe("Doc Ponds");
    expect(says("Dinner, 16 Main St, Stowe")).toBe("16 Main St");
    expect(says("Dinner, 16 Main St, Stowe", { place: ponds })).toBe(
      "Doc Ponds",
    );
    expect(says("Nap at the hotel")).toBe("Pine Lodge");
    expect(says("Nap at the hotel", { place: ponds })).toBe("Doc Ponds");
    expect(says("Nap at the hotel", { place: null })).toBeNull();
    expect(says("Dinner, 16 Main St", { place: null })).toBe("16 Main St");
    expect(says("Nap", { place: atLodge })).toBe("Pine Lodge");
  });

  it("is never the stay for a stay", () => {
    const stay = draft("Harbor Hotel", { place: atLodge });
    expect(stay).toMatchObject({ goesTo: null, place: null });
  });

  it("is not asked for a train, which has two", () => {
    expect(hasOnePlace(draft("Train to Burlington 5pm"))).toBe(false);
    expect(hasOnePlace(draft("Drive to Burlington"))).toBe(true);
    expect(hasOnePlace(draft("Back to the hotel by bus"))).toBe(true);
  });

  it("offers to look for the name that is there already", () => {
    const named = (text: string) => placeInName(draft(text));
    expect(named("Dinner at Doc Ponds 7pm")).toBe("Doc Ponds");
    expect(named("Doc Ponds")).toBe("Doc Ponds");
    expect(named("Harbor hotel")).toBe("Harbor hotel");
    expect(named("Ice skating")).toBeNull();
    expect(named("Nap at the lodge")).toBeNull();
    expect(named("Dinner")).toBeNull();
  });
});
