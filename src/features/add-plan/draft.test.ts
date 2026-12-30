import { describe, expect, it } from "vitest";
import { inBareNights, lengthWords, type Picks, readDraft } from "./draft";

const FRI = "2027-01-01";
const SAT = "2027-01-02";
const SUN = "2027-01-03";
const around = { days: [FRI, SAT, SUN], near: SAT, today: null };
const gap = { day: SAT, at: 14 * 60 + 40, until: 18 * 60 + 30 };
const draft = (
  text: string,
  picks: Picks = {},
  from: typeof gap | null = null,
) => readDraft(text, picks, around, from);
/** Started from the nights until Sunday. */
const bare = (picks: Picks, isMeant = true) =>
  inBareNights({ until: SUN, isMeant }, picks);

describe("a plan started as a way to get there", () => {
  const meant = "travel";

  it("is travel when the words don't say what it is", () => {
    expect(draft("Fri 9am to Boston", { meant })).toMatchObject({
      kind: "travel",
      category: "travel",
      length: null,
    });
  });

  it("is what the words say when they do", () => {
    expect(draft("dinner 7pm", { meant })).toMatchObject({ kind: "meal" });
    expect(draft("hotel friday", { meant })).toMatchObject({ kind: "stay" });
  });

  it("gives way to a kind that is picked", () => {
    expect(draft("to Boston", { meant, kind: "activity" }).kind).toBe(
      "activity",
    );
  });
});

describe("reading what is typed", () => {
  it("sets the day, the kind, the time and the length", () => {
    expect(draft("Fri dinner 7pm")).toEqual({
      title: "Dinner",
      kind: "meal",
      category: "food",
      status: "planned",
      day: FRI,
      when: { at: 19 * 60 },
      length: 120,
      isLengthSaid: false,
      until: null,
      out: null,
      open: [],
      travelMode: null,
      goesTo: null,
      place: null,
      outside: null,
      isDayOpen: false,
      note: null,
      arrives: null,
    });
    expect(draft("Hot cocoa at 4", {}, gap)).toMatchObject({
      title: "Hot cocoa",
      kind: "meal",
      day: SAT,
      when: { at: 16 * 60 },
      length: 60,
    });
  });

  it("never makes up an hour", () => {
    expect(draft("Museum")).toMatchObject({ when: null, length: null });
    expect(draft("Dinner at Harrison's").when).toEqual({ part: "dinner" });
    expect(draft("Skating Sunday afternoon")).toMatchObject({
      title: "Skating",
      day: SUN,
      when: { part: "afternoon" },
    });
    expect(draft("Skating after lunch").when).toMatchObject({
      by: { says: "after lunch" },
    });
  });

  it("does not make up when a journey ends", () => {
    expect(draft("Train 9:15am")).toMatchObject({
      kind: "travel",
      when: { at: 9 * 60 + 15 },
      length: null,
    });
    expect(draft("Train 9:15am to 12:45pm").length).toBe(210);
    expect(draft("Bar crawl 10pm to 1am").length).toBe(180);
  });

  it("starts at the free time it was opened from", () => {
    expect(draft("Sledding", {}, gap)).toMatchObject({
      when: { at: 14 * 60 + 45 },
      length: 120,
    });
    // On another day the gap says nothing.
    expect(draft("Sledding Sunday", {}, gap)).toMatchObject({
      day: SUN,
      when: null,
    });
    // Dinner is not at a quarter to three because the gap is.
    expect(draft("Dinner", {}, { ...gap, until: 23 * 60 }).when).toEqual({
      at: 19 * 60,
    });
    expect(draft("Museum", {}, { ...gap, until: 16 * 60 }).length).toBe(75);
  });

  it("keeps a maybe on its day, and an idea without one", () => {
    expect(draft("Skiing?")).toMatchObject({ status: "idea", day: SAT });
    expect(draft("Skiing 9am", { day: null })).toMatchObject({
      status: "idea",
      day: null,
      when: null,
    });
  });

  it("has a stay last to the end of the trip unless it is shorter", () => {
    expect(draft("Check in at the lodge 3pm Fri")).toMatchObject({
      kind: "stay",
      day: FRI,
      length: null,
      until: SUN,
    });
    expect(draft("Lodge Fri", { kind: "stay", until: SAT }).until).toBe(SAT);
    expect(draft("Check out 11am Fri").until).toBeNull();
    expect(draft("Lodge Sun", { kind: "stay" }).until).toBeNull();
  });

  it("lasts the nights the words say, unless a day is picked", () => {
    const one = draft("Harbor Hotel, 1 night Fri");
    expect(one).toMatchObject({ title: "Harbor Hotel", day: FRI, until: SAT });
    expect(draft("The Marlowe for two nights Fri 3pm")).toMatchObject({
      title: "The Marlowe",
      kind: "stay",
      when: { at: 15 * 60 },
      until: SUN,
    });
    // It says more than the nights without a bed it was started from.
    expect(draft("Harbor Hotel, 1 night", bare({ day: FRI }))).toMatchObject({
      title: "Harbor Hotel",
      until: SAT,
    });
    expect(
      draft("Harbor Hotel, 1 night", bare({ day: FRI, until: SUN })).until,
    ).toBe(SUN);
    expect(draft("Harbor Hotel 3-night stay Fri").until).toBe("2027-01-04");
    expect(draft("3 nights at the inn Fri")).toMatchObject({
      title: "3 nights at the inn",
      until: "2027-01-04",
    });
  });

  it.each([
    "Jazz festival 3 nights",
    "Sledding one night",
    "Route 66 night drive",
  ])("sees no stay in %s", (words) => {
    expect(draft(words)).toMatchObject({ until: null, title: words });
  });

  it("is a stay when it was started from nights without a bed", () => {
    expect(draft("Harbor Hotel 3pm", bare({ day: SAT }))).toMatchObject({
      title: "Harbor Hotel",
      kind: "stay",
      day: SAT,
      until: SUN,
      open: ["booked"],
    });
    expect(draft("Harbor Hotel", bare({ day: null })).status).toBe("idea");
    // Words that were in the line already may be for something else.
    expect(draft("Skating", bare({}, false)).kind).toBe("activity");
    expect(draft("Harbor Grill", bare({ kind: "meal" }))).toMatchObject({
      status: "planned",
      until: null,
    });
  });
});

describe("how long, when the line says it", () => {
  it("counts from the hour, typed or picked", () => {
    expect(draft("Hike 3 hours 8am")).toMatchObject({
      title: "Hike",
      when: { at: 8 * 60 },
      length: 180,
    });
    expect(draft("Hike 3 hours", { when: { at: 9 * 60 } })).toMatchObject({
      title: "Hike",
      length: 180,
    });
    expect(draft("Hike 3 hours", {}, gap)).toMatchObject({
      title: "Hike",
      length: 180,
    });
    expect(draft("Hike 3 hours")).toMatchObject({
      title: "Hike 3 hours",
      when: null,
      length: null,
    });
    expect(draft("Hike 3 hours 8am", { length: 60 }).length).toBe(60);
  });
});

describe("their own hotel and home", () => {
  it.each([
    ["Back to the hotel 9pm", "travel", "stay"],
    ["Walk back to the lodge", "travel", "stay"],
    ["Return to the hotel after dinner", "travel", "stay"],
    ["Home by 6pm", "travel", "home"],
    ["Nap at the hotel", "downtime", "stay"],
    ["Hot tub at our cabin", "activity", "stay"],
    ["Breakfast at the hotel 8am", "food", "stay"],
    ["Dinner at home", "food", "home"],
  ])("reads %s as no second stay", (words, category, goesTo) => {
    expect(draft(words)).toMatchObject({ category, goesTo, until: null });
  });

  it.each([
    "Hotel",
    "Stay at the hotel",
    "Night at the hotel",
    "Check in at the hotel 3pm",
  ])("still adds a stay for %s", (words) => {
    expect(draft(words)).toMatchObject({ category: "lodging", goesTo: null });
  });

  it("gives a plan at a named place none of theirs", () => {
    expect(draft("Dinner at Harrison's").goesTo).toBeNull();
    expect(draft("Back to the Fieldstone Lodge").goesTo).toBeNull();
    // Made a stay by hand, it is one.
    expect(draft("Nap at the hotel", { kind: "stay" })).toMatchObject({
      category: "lodging",
      goesTo: null,
    });
  });
});

describe("what is picked by hand", () => {
  it("wins over the words", () => {
    expect(
      draft("Fri dinner 7pm", {
        day: SUN,
        when: { at: 18 * 60 },
        length: 45,
        kind: "activity",
      }),
    ).toMatchObject({
      title: "Dinner",
      category: "activity",
      day: SUN,
      when: { at: 18 * 60 },
      length: 45,
    });
    expect(draft("Dinner 7pm", { when: null })).toMatchObject({
      when: null,
      length: null,
    });
  });

  it("says when a day is not on the trip, until one is picked", () => {
    expect(draft("Wed dinner").outside).toBe("Wednesday");
    expect(draft("Wed dinner", { day: SAT }).outside).toBeNull();
  });
});

describe("lengthWords", () => {
  it("reads like a person would say it", () => {
    expect([45, 60, 90, 120].map(lengthWords)).toEqual([
      "45 min",
      "1 hour",
      "1 hr 30 min",
      "2 hours",
    ]);
  });
});
