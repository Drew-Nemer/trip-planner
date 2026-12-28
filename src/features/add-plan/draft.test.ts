import { describe, expect, it } from "vitest";
import { lengthWords, readDraft } from "./draft";

const SAT = "2027-01-02";
const SUN = "2027-01-03";
const where = {
  gap: null,
  openOn: SAT,
  free: {
    [SAT]: [
      { at: 14 * 60, until: 18 * 60 + 30 },
      { at: 21 * 60 + 30, until: null },
    ],
    [SUN]: [{ at: 7 * 60, until: null }],
  },
  now: null,
};
const gap = { day: SAT, at: 14 * 60 + 40, until: 18 * 60 + 30 };

describe("reading what is typed", () => {
  it("fills in the day, time and length around the words", () => {
    expect(readDraft("Hot cocoa at 4", {}, { ...where, gap })).toMatchObject({
      title: "Hot cocoa",
      kind: "meal",
      category: "food",
      status: "planned",
      day: SAT,
      at: 16 * 60,
      length: 60,
    });
  });

  it("knows when meals are", () => {
    const at = (text: string) => readDraft(text, {}, where).at;
    expect(at("Dinner at Harrison's")).toBe(19 * 60);
    expect(at("breakfast")).toBe(8 * 60);
    expect(at("Dinner 8:15")).toBe(20 * 60 + 15);
  });

  it("starts at the gap it was opened from", () => {
    expect(readDraft("Sledding", {}, { ...where, gap })).toMatchObject({
      at: 14 * 60 + 45,
      length: 120,
    });
    // Dinner is not at half past two because the gap is.
    expect(readDraft("Dinner", {}, { ...where, gap }).at).toBe(14 * 60 + 45);
    expect(
      readDraft("Dinner", {}, { ...where, gap: { ...gap, until: null } }).at,
    ).toBe(19 * 60);
  });

  it("is no longer than the gap", () => {
    const short = { day: SAT, at: 600, until: 690 };
    expect(readDraft("Museum", {}, { ...where, gap: short }).length).toBe(90);
  });

  it("finds the first free time, and never one that has gone", () => {
    expect(readDraft("Museum", {}, where).at).toBe(14 * 60);
    expect(
      readDraft(
        "Museum",
        {},
        {
          ...where,
          now: { day: SAT, minutes: 15 * 60 + 5 },
        },
      ).at,
    ).toBe(15 * 60 + 15);
  });

  it("asks nothing of a maybe or a to-do", () => {
    expect(readDraft("sushi?", {}, where)).toMatchObject({
      title: "Sushi",
      kind: "idea",
      category: "food",
      status: "idea",
      at: null,
      length: null,
    });
    expect(readDraft("Buy gloves", { kind: "todo" }, where)).toMatchObject({
      category: "other",
      status: "planned",
      at: null,
    });
  });

  it("gives a moment no length", () => {
    expect(readDraft("Get up 7:15", {}, where)).toMatchObject({
      at: 7 * 60 + 15,
      length: null,
    });
    expect(readDraft("The lodge", { kind: "stay" }, where)).toMatchObject({
      category: "lodging",
      at: 15 * 60,
      length: null,
    });
  });

  it("reads a start and an end", () => {
    expect(readDraft("Ski 9am-3pm by shuttle", {}, where)).toMatchObject({
      title: "Ski",
      at: 9 * 60,
      length: 6 * 60,
      travelMode: "shuttle",
    });
  });
});

describe("what is picked by hand", () => {
  it("wins over the words", () => {
    expect(
      readDraft(
        "Dinner 7pm",
        { day: SUN, at: 20 * 60, length: 30, kind: "activity" },
        where,
      ),
    ).toMatchObject({
      day: SUN,
      at: 20 * 60,
      length: 30,
      category: "activity",
    });
  });

  it("can be no time at all", () => {
    expect(readDraft("Dinner 7pm", { at: null }, where)).toMatchObject({
      at: null,
      length: null,
    });
  });

  it("keeps a photo plan one when it is called an activity", () => {
    expect(
      readDraft("Photos at the ranch", { kind: "activity" }, where).category,
    ).toBe("photo");
  });

  it("forgets the gap on another day", () => {
    expect(readDraft("Museum", { day: SUN }, { ...where, gap }).at).toBe(
      7 * 60,
    );
  });
});

it("says a length plainly", () => {
  expect([45, 60, 90, 120].map(lengthWords)).toEqual([
    "45 min",
    "1 hour",
    "1 hr 30 min",
    "2 hours",
  ]);
});
