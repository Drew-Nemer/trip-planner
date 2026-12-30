import { describe, expect, it } from "vitest";
import { readDraft } from "./draft";
import { newPlanFrom } from "./new-plan";
import { withoutArrival } from "./shorten";

const [FRI, SAT, SUN] = ["2027-03-05", "2027-03-06", "2027-03-07"];
const around = { days: [FRI, SAT, SUN], near: FRI, today: null };
const saved = (line: string, picks = {}) =>
  newPlanFrom(readDraft(line, picks, around));

describe("a journey that only says when it gets in", () => {
  it("is saved with that hour as its end, so that leaving can be asked", () => {
    expect(saved("Saturday coach to Dorset arrives at 2:40 PM")).toMatchObject({
      title: "Coach to Dorset",
      category: "travel",
      day: SAT,
      start_time: null,
      end_time: "14:40",
      place_at: 14 * 60 + 40,
      notes: null,
    });
  });

  it("keeps the rest of what was said", () => {
    expect(
      saved("Take the train from Albany to Lakeport and arrive at 4:10 p.m."),
    ).toMatchObject({ end_time: "16:10", notes: "From Albany" });
    expect(withoutArrival("Bring snacks. Arrives at noon. From Albany")).toBe(
      "Bring snacks. From Albany",
    );
    expect(withoutArrival("Bring snacks. Arrives at noon")).toBe(
      "Bring snacks",
    );
  });

  it("has both hours once somebody picks when it leaves", () => {
    const line = "Bus to Lakeport and arrive at 4:10 PM";
    expect(saved(line, { when: { at: 13 * 60 } })).toMatchObject({
      start_time: "13:00",
      end_time: "16:10",
      notes: null,
    });
    // As long as it was picked to be, and what was said is not lost.
    expect(saved(line, { when: { at: 13 * 60 }, length: 60 })).toMatchObject({
      end_time: "14:00",
      notes: "Arrives at 4:10 PM",
    });
  });

  it("goes by what was picked where the two don't fit", () => {
    const line = "Bus to Lakeport and arrive at 4:10 PM";
    for (const when of [{ part: "evening" }, { at: 17 * 60 }, null]) {
      expect(saved(line, { when })).toMatchObject({
        end_time: null,
        notes: "Arrives at 4:10 PM",
      });
    }
  });

  it("is about journeys only", () => {
    expect(
      saved("Grandma arrives at 4:10 PM", { kind: "activity" }),
    ).toMatchObject({ end_time: null, notes: "Arrives at 4:10 PM" });
    expect(saved("Train at 2pm arrives at 6")).toMatchObject({
      start_time: "14:00",
      end_time: "18:00",
    });
  });
});
