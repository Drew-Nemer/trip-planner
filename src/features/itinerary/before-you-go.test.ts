import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { beforeYouGo } from "./before-you-go";
import { findingHref } from "./finding";
import { checkTrip } from "./trip-check";

const trip = { start_date: "2027-01-01", end_date: "2027-01-03" };

let made = 0;
function plan(fields: Partial<Activity> & { title: string }): Activity {
  made += 1;
  return {
    id: `plan-${made}`,
    space_id: "space",
    trip_id: "trip",
    category: "activity",
    status: "planned",
    day: "2027-01-01",
    start_time: null,
    end_time: null,
    end_day: null,
    location: "Main Street",
    url: null,
    phone: null,
    confirmation: null,
    cost: null,
    notes: null,
    lat: null,
    lon: null,
    located_as: null,
    travel_mode: null,
    travel_minutes: null,
    leave_at: null,
    spare_minutes: null,
    entry: null,
    entry_ready: false,
    goers: null,
    on_shelf: false,
    place_at: null,
    arrives_at: null,
    skipped_from: null,
    cancel_day: null,
    cancel_time: null,
    created_at: "2026-12-28T00:00:00Z",
    ...fields,
  };
}

const lodge = () =>
  plan({
    title: "The lodge",
    category: "lodging",
    status: "booked",
    confirmation: "AB-1",
    end_day: "2027-01-03",
  });

const settled = () => [
  lodge(),
  plan({ title: "Walk the village" }),
  plan({ title: "Snowshoe loop", day: "2027-01-02" }),
  plan({ title: "Museum", day: "2027-01-03" }),
];

const dinner = (fields: Partial<Activity> = {}) =>
  plan({
    title: "Dinner",
    category: "food",
    status: "booked",
    start_time: "19:00",
    ...fields,
  });

describe("beforeYouGo", () => {
  it("says nothing about a trip with no firm plans", () => {
    expect(beforeYouGo(trip, [], null)).toBeNull();
    expect(
      beforeYouGo(
        trip,
        [
          plan({ title: "Skating", status: "idea" }),
          plan({ title: "Tubing", status: "skipped" }),
        ],
        null,
      ),
    ).toBeNull();
  });

  it("is quiet and clear when everything is settled", () => {
    expect(beforeYouGo(trip, settled(), "2026-12-28")).toEqual({
      line: "Nothing needs fixing",
      pressing: [],
      notes: [],
      fine: [],
    });
  });

  it("counts one thing and several things in words that fit", () => {
    const one = beforeYouGo(trip, [...settled(), dinner()], "2026-12-28");
    expect(one?.line).toBe("1 thing to check before you go");
    const two = beforeYouGo(
      trip,
      [...settled(), dinner(), dinner({ title: "Spa", day: "2027-01-02" })],
      "2026-12-28",
    );
    expect(two?.line).toBe("2 things to check before you go");
  });

  it("keeps notes out of the count", () => {
    const block = beforeYouGo(
      trip,
      settled().filter((item) => item.day !== "2027-01-02"),
      "2026-12-28",
    );
    expect(block?.line).toBe("Nothing needs fixing");
    expect(block?.notes.map((note) => note.text)).toEqual([
      "Nothing is planned yet for Sat, Jan 2.",
    ]);
  });

  it("drops the days behind and the words 'before you go' on the trip", () => {
    const plans = [
      ...settled(),
      dinner(),
      dinner({ title: "Spa", day: "2027-01-02" }),
    ];
    const block = beforeYouGo(trip, plans, "2027-01-02");
    expect(block?.line).toBe("1 thing to check");
    expect(block?.pressing.map((finding) => finding.day)).toEqual([
      "2027-01-02",
    ]);
  });

  it("does not count what somebody said is fine", () => {
    const plans = [...settled(), dinner()];
    const [clash] = checkTrip(trip, plans);
    const block = beforeYouGo(trip, plans, null, {
      findings: [],
      fine: [clash],
    });
    expect(block).toMatchObject({
      line: "Nothing needs fixing",
      pressing: [],
      fine: [clash],
    });
  });

  it("is gone once the trip is over, and still there on its last day", () => {
    expect(beforeYouGo(trip, settled(), "2027-01-04")).toBeNull();
    expect(beforeYouGo(trip, settled(), "2027-01-03")).not.toBeNull();
  });

  it("reads the whole trip while the date is not known yet", () => {
    const block = beforeYouGo(trip, [...settled(), dinner()], null);
    expect(block?.line).toBe("1 thing to check before you go");
  });
});

describe("findingHref", () => {
  const finding = {
    kind: "clash" as const,
    weight: "fix" as const,
    day: "2027-01-01",
    planIds: ["a", "b"],
    on: "b",
    text: "",
    short: "",
    key: "clash:2027-01-01:a:b",
    fix: null,
  };

  it("opens the plan to change, when there is something to do", () => {
    expect(
      findingHref("/plan", {
        ...finding,
        fix: { do: "open", words: "Set the days", planId: "a" },
      }),
    ).toBe("/plan#plan-a");
  });

  it("opens the later of two plans, a day, or the page", () => {
    expect(findingHref("/plan", finding)).toBe("/plan#plan-b");
    expect(findingHref("/plan", { ...finding, planIds: [] })).toBe(
      "/plan#day-2027-01-01",
    );
    expect(findingHref("/plan", { ...finding, planIds: [], day: null })).toBe(
      "/plan",
    );
  });
});
