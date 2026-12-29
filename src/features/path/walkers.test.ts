import { describe, expect, it } from "vitest";
import type { Stop } from "@/features/board/stops";
import type { Activity } from "@/lib/database.types";
import { pathDays } from "./path-days";
import { walkersOf } from "./walkers";

const stop = (
  id: string,
  day: string,
  time: string | null,
  over: Partial<Activity> = {},
  checkOut = false,
): Stop => ({
  id,
  day,
  time,
  name: id,
  checkOut,
  outfit: null,
  plan: { category: "activity", end_time: null, ...over } as Activity,
});

const maya = { id: "maya", name: "Maya", figure: undefined };
const theo = { id: "theo", name: "Theo", figure: undefined };

describe("walkersOf", () => {
  const breakfast = stop("breakfast", "2027-06-01", "08:00:00");
  const pottery = stop("pottery", "2027-06-01", "10:00:00", {
    end_time: "12:00:00",
  });
  const fishing = stop("fishing", "2027-06-01", "11:00:00", {
    end_time: "14:00:00",
  });
  const dinner = stop("dinner", "2027-06-01", "19:00:00");
  const next = stop("next", "2027-06-02", "09:00:00");
  const stops = [breakfast, pottery, fishing, dinner, next];

  it("dresses each person in their own look at every stop", () => {
    const [her, him] = walkersOf([maya, theo], stops, {
      maya: ["linen", "apron", null, "gown", "linen"],
      theo: ["shirt", null, "waders", "suit", "shirt"],
    });
    expect(her.wears).toEqual(["linen", "apron", "apron", "gown", "linen"]);
    expect(him.wears).toEqual(["shirt", "waders", "waders", "suit", "shirt"]);
  });

  it("sends each to their own plan when two are on at once", () => {
    const [her, him] = walkersOf([maya, theo], stops, {
      maya: ["linen", "apron", null, "gown", "linen"],
      theo: ["shirt", null, "waders", "suit", "shirt"],
    });
    expect(her.at).toEqual([0, 1, 1, 3, 4]);
    expect(him.at).toEqual([0, 2, 2, 3, 4]);
  });

  it("keeps on what they wore earlier, where nothing was chosen", () => {
    const [her] = walkersOf([maya], stops, {
      maya: ["linen", null, null, null, null],
    });
    expect(her.wears).toEqual(Array(5).fill("linen"));
    expect(her.at).toEqual([0, 1, 2, 3, 4]);
  });

  it("puts on what they wear next that day before yesterday's", () => {
    const [her] = walkersOf(
      [maya],
      [dinner, next, stop("hike", "2027-06-02", "11:00:00")],
      { maya: ["gown", null, "boots"] },
    );
    expect(her.wears).toEqual(["gown", "boots", "boots"]);
  });

  it("leaves someone without any outfit undressed for the page to fill", () => {
    const [her] = walkersOf([maya], stops, {});
    expect(her.wears).toEqual(Array(5).fill(null));
  });
});

describe("pathDays", () => {
  const places = [
    { from: "2027-06-01", to: "2027-06-02" },
    { from: "2027-06-03", to: "2027-06-04" },
  ];
  const train = stop("train", "2027-06-03", "09:00:00", {
    category: "travel",
  });
  const out = stop(
    "out",
    "2027-06-03",
    "11:00:00",
    { category: "lodging" },
    true,
  );
  const dinner = stop("dinner", "2027-06-03", "19:00:00");
  const days = ["2027-06-01", "2027-06-02", "2027-06-03", "2027-06-04"].map(
    (day) => ({
      day,
      stops: day === "2027-06-03" ? [train, out, dinner] : [],
    }),
  );

  it("says which place each day is spent in", () => {
    expect(pathDays(days, places).map(({ place }) => place)).toEqual([
      0, 0, 1, 1,
    ]);
  });

  it("checks out before it sets off for the next place", () => {
    const { stops } = pathDays(days, places)[2];
    expect(stops.map(({ id }) => id)).toEqual(["out", "train", "dinner"]);
    // Never later than the ride she has to catch.
    expect(stops[0].time).toBe("09:00:00");
  });

  it("leaves a day trip in the order it was planned", () => {
    const [{ stops }] = pathDays(
      [{ day: "2027-06-01", stops: [train, out] }],
      places,
    );
    expect(stops.map(({ id }) => id)).toEqual(["train", "out"]);
  });
});
