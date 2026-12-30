import { describe, expect, it } from "vitest";
import {
  firstShown,
  homePlace,
  isTripView,
  keeping,
  LEVELS,
  nearestLevel,
  outfitsHref,
  packingHref,
  phoneLevels,
  readDay,
  readDays,
  stillKept,
  type TripPlace,
  tripHref,
  zoomed,
} from "./trip-views";

const TRIP = { id: "trip", start_date: "2027-01-01", end_date: "2027-01-10" };
const WEEKEND = { ...TRIP, end_date: "2027-01-03" };
const DAY = "2027-01-02";
const href = (place: TripPlace) => tripHref("key", "trip", place);

describe("tripHref", () => {
  it("puts the path at the board and the calendar at the schedule", () => {
    expect(href({ look: "path", days: "all" })).toBe(
      "/s/key/t/trip/board?days=all",
    );
    expect(href({ look: "calendar", days: 3, day: DAY })).toBe(
      "/s/key/t/trip/schedule?days=3&day=2027-01-02",
    );
    expect(href({ look: "calendar", days: "all" })).toBe(
      "/s/key/t/trip/schedule?days=all",
    );
  });

  it("puts the map on a page of its own", () => {
    expect(href({ look: "map", days: 1, day: DAY })).toBe(
      "/s/key/t/trip/map?days=1&day=2027-01-02",
    );
  });

  it("opens the day list for one day of the calendar", () => {
    expect(href({ look: "calendar", days: 1, day: DAY })).toBe(
      "/s/key/t/trip?day=2027-01-02",
    );
  });

  it("carries the zoom and the filters over to the path", () => {
    expect(
      href({ look: "path", days: 1, day: DAY, show: "food", outfits: "off" }),
    ).toBe("/s/key/t/trip/board?days=1&day=2027-01-02&show=food&outfits=off");
  });
});

describe("zoomed", () => {
  it("steps through what the calendar can draw", () => {
    expect(zoomed("calendar", 1, TRIP, "out")).toBe(3);
    expect(zoomed("calendar", 3, TRIP, "out")).toBe(5);
    expect(zoomed("calendar", 5, TRIP, "out")).toBe("all");
    expect(zoomed("calendar", "all", TRIP, "in")).toBe(5);
    expect(zoomed("calendar", 3, TRIP, "in")).toBe(1);
  });

  it("stops at both ends", () => {
    expect(zoomed("calendar", 1, TRIP, "in")).toBeNull();
    expect(zoomed("calendar", "all", TRIP, "out")).toBeNull();
  });

  it("passes over levels wider than the trip", () => {
    expect(zoomed("calendar", 1, WEEKEND, "out")).toBe("all");
    expect(zoomed("calendar", "all", WEEKEND, "in")).toBe(1);
  });

  it("still has a day list for a trip of one day", () => {
    const day = { ...TRIP, end_date: TRIP.start_date };
    expect(zoomed("calendar", "all", day, "in")).toBe(1);
  });
});

describe("the map", () => {
  it("shows one day or all of them", () => {
    expect(zoomed("map", "all", TRIP, "in")).toBe(1);
    expect(zoomed("map", 1, TRIP, "out")).toBe("all");
    expect(nearestLevel("map", 3)).toBe("all");
  });

  it("opens on today during the trip", () => {
    expect(homePlace(TRIP, "2027-01-04", "map")).toEqual({
      look: "map",
      days: 1,
      day: "2027-01-04",
    });
  });
});

describe("the calendar on a phone", () => {
  it("skips five days, which would look the same as three", () => {
    const levels = phoneLevels(10);
    expect(zoomed("calendar", 3, TRIP, "out", levels)).toBe("all");
    expect(zoomed("calendar", "all", TRIP, "in", levels)).toBe(3);
    expect(nearestLevel("calendar", 5, levels)).toBe("all");
  });

  it("goes from a trip of a few days straight to one day", () => {
    const trip = { ...TRIP, end_date: "2027-01-04" };
    expect(zoomed("calendar", "all", trip, "in", phoneLevels(4))).toBe(1);
    expect(zoomed("calendar", 1, trip, "out", phoneLevels(4))).toBe("all");
  });
});

describe("nearestLevel", () => {
  it("never leaves a day out", () => {
    expect(nearestLevel("calendar", 2)).toBe(3);
    expect(nearestLevel("calendar", 4)).toBe(5);
    expect(nearestLevel("calendar", 7)).toBe("all");
    expect(nearestLevel("calendar", 12)).toBe("all");
  });
});

describe("homePlace", () => {
  it("shows the whole trip before leaving", () => {
    expect(homePlace(TRIP, "2026-12-28", "path")).toEqual({
      look: "path",
      days: "all",
    });
    expect(homePlace(TRIP, null, "calendar").days).toBe("all");
  });

  it("shows today during the trip, and the last day after it", () => {
    expect(homePlace(TRIP, "2027-01-04", "calendar")).toEqual({
      look: "calendar",
      days: 1,
      day: "2027-01-04",
    });
    expect(homePlace(TRIP, "2027-02-01", "calendar").day).toBe("2027-01-10");
  });

  it("keeps to a look that can come that close", () => {
    const { look } = homePlace(TRIP, "2027-01-04", "path");
    expect(LEVELS[look]).toContain(1);
  });
});

describe("what an address says", () => {
  it("reads the days across, and the words of older links", () => {
    expect(readDays("3")).toBe(3);
    expect(readDays("all")).toBe("all");
    expect(readDays(null, "week")).toBe(7);
    expect(readDays("0", "toString")).toBeUndefined();
    expect(readDays("many")).toBeUndefined();
  });

  it("reads a day, and nothing else", () => {
    expect(readDay(DAY)).toBe(DAY);
    expect(readDay("tomorrow")).toBeUndefined();
  });
});

describe("firstShown", () => {
  const from = (day: string, days: number | "all") =>
    firstShown(day, days, TRIP.start_date, TRIP.end_date);

  it("starts on the day looked at", () => {
    expect(from("2027-01-04", 3)).toBe("2027-01-04");
  });

  it("stays within the trip", () => {
    expect(from("2027-01-10", 3)).toBe("2027-01-08");
    expect(from("2026-12-30", 3)).toBe("2027-01-01");
    expect(from("2027-01-10", 30)).toBe("2027-01-01");
    expect(from("2027-01-10", "all")).toBe("2027-01-01");
  });
});

describe("isTripView", () => {
  const at = (path: string) =>
    isTripView(`/s/key/t/trip${path}`, "key", "trip");

  it("knows every look", () => {
    for (const path of [
      "",
      "/schedule",
      "/board",
      "/map",
      "/bookings",
      "/summary",
    ]) {
      expect(at(path)).toBe(true);
    }
  });

  it("leaves the other areas out", () => {
    expect(at("/packing")).toBe(false);
    expect(at("/outfits")).toBe(false);
  });
});

describe("what the other areas open on", () => {
  it("takes the person and the day to Outfits", () => {
    expect(outfitsHref("key", "trip", { who: "sam", day: DAY })).toBe(
      "/s/key/t/trip/outfits?who=sam&at=2027-01-02",
    );
    expect(outfitsHref("key", "trip", {})).toBe("/s/key/t/trip/outfits");
  });

  it("opens the bag that was open, or else one of that person's", () => {
    expect(packingHref("key", "trip", { who: "sam", bag: "tote" })).toBe(
      "/s/key/t/trip/packing?bag=tote",
    );
    expect(packingHref("key", "trip", { who: "sam" })).toBe(
      "/s/key/t/trip/packing?for=sam",
    );
    expect(packingHref("key", "trip", { day: DAY })).toBe(
      "/s/key/t/trip/packing",
    );
  });

  it("lets go of the bag when it turns to someone else", () => {
    const before = { day: DAY, who: "sam", bag: "tote" };
    expect(keeping(before, { who: "maya" }, DAY)).toEqual({
      day: DAY,
      who: "maya",
      bag: undefined,
    });
    expect(keeping(before, { who: "sam" }, DAY)).toEqual(before);
    expect(keeping(before, { who: "maya", bag: "carry-on" }, DAY).bag).toBe(
      "carry-on",
    );
  });
});

describe("a trip left open overnight", () => {
  const EVENING = "2027-01-02";
  const MORNING = "2027-01-03";
  const left = (day: string) =>
    keeping({ who: "sam" }, { look: "path", days: 1, day }, EVENING);

  it("lets go of today once that day is over", () => {
    const kept = left(EVENING);
    expect(stillKept(kept, EVENING)).toMatchObject({ day: EVENING });
    expect(stillKept(kept, MORNING)).toEqual({
      look: "path",
      days: 1,
      who: "sam",
    });
  });

  it("stays on another day someone chose", () => {
    expect(stillKept(left("2027-01-05"), MORNING).day).toBe("2027-01-05");
  });

  it("stays on yesterday when someone goes back to it in the morning", () => {
    const back = keeping(
      stillKept(left(EVENING), MORNING),
      { day: EVENING },
      MORNING,
    );
    expect(stillKept(back, MORNING).day).toBe(EVENING);
  });

  it("knows a chosen day from today again after the next one is picked", () => {
    const next = keeping(left(EVENING), { day: "2027-01-05" }, EVENING);
    expect(stillKept(next, MORNING).day).toBe("2027-01-05");
    const again = keeping(next, { who: "maya" }, MORNING);
    expect(stillKept(again, "2027-01-04").day).toBe("2027-01-05");
  });
});
