import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { beforeYouGo, firstToCheck } from "./before-you-go";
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
    goes_to: null,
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
    confirmation: "D-1",
    // Not in hand yet, which is one thing to check.
    entry: "Voucher",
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

  it("says in a line what the first thing to check is", () => {
    const first = (...more: Activity[]) => {
      const plans = [...settled(), ...more];
      const block = beforeYouGo(trip, plans, "2026-12-28");
      return firstToCheck(block?.pressing ?? []);
    };
    expect(first()).toBeNull();
    const coach = { category: "travel", travel_mode: "bus" } as const;
    expect(first(plan({ title: "Coach to Stowe", ...coach }))).toBe(
      "Coach to Stowe: not marked booked",
    );
    // About the whole trip there is no plan to name.
    const late = ["2027-01-05", "2027-01-06"].map((day) =>
      plan({ title: "Skating", day }),
    );
    expect(first(...late)).toBe("2 plans are after the trip ends");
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

  it("says in one line which plans may need booking", () => {
    const plans = ["Spa", "Ski lesson", "Brewery tour", "Sleigh ride", "Show"];
    const block = beforeYouGo(
      trip,
      [
        ...settled(),
        ...plans.map((title, index) =>
          dinner({
            id: `plan-${index}`,
            title,
            status: "planned",
            start_time: `${10 + index * 2}:00`,
            confirmation: null,
            entry: null,
            end_time: null,
          }),
        ),
      ],
      "2026-12-28",
    );
    const said = block?.notes.filter(({ kind }) => kind === "may-need-booking");
    expect(said?.map(({ text }) => text)).toEqual([
      "5 plans may need booking: Spa, Ski lesson, Brewery tour, and 2 more.",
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

  it("makes one row of several plans past the end of the trip", () => {
    const late = (title: string, day: string) => plan({ title, day });
    const plans = [
      ...settled(),
      late("Skating", "2027-01-04"),
      late("Spa", "2027-01-05"),
    ];
    const block = beforeYouGo(trip, plans, null);
    expect(block?.line).toBe("1 thing to check before you go");
    const [row] = block?.pressing ?? [];
    expect(row).toMatchObject({
      text: "2 plans are after the trip ends on Sun, Jan 3.",
      short: "2 plans are after the trip ends",
      detail: "It ends Sun, Jan 3",
      day: "2027-01-04",
      covers: checkTrip(trip, plans)
        .filter(({ kind }) => kind === "outside")
        .map(({ key }) => key),
    });
    expect(findingHref("/plan", row)).toBe("/plan?day=2027-01-04");
    // One plan past the end is that plan's own row.
    const alone = beforeYouGo(trip, plans.slice(0, -1), null);
    expect(alone?.pressing).toMatchObject([
      { title: "Skating", short: "The day after the trip ends" },
    ]);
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
    title: "Dinner",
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
    ).toBe("/plan?day=2027-01-01#plan-a");
  });

  it("opens the later of two plans, a day, or the page", () => {
    expect(findingHref("/plan", finding)).toBe("/plan?day=2027-01-01#plan-b");
    expect(findingHref("/plan", { ...finding, planIds: [] })).toBe(
      "/plan?day=2027-01-01",
    );
    expect(findingHref("/plan", { ...finding, planIds: [], day: null })).toBe(
      "/plan",
    );
  });
});
