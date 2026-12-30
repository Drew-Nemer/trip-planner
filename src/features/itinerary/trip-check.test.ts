import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { checkTrip, type TripCheckKind, tripCheckLine } from "./trip-check";
import { nightsWithoutAStay } from "./trip-problems";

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
    location: "Stowe, VT",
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
    created_at: `2026-12-28T00:00:${String(made % 60).padStart(2, "0")}Z`,
    ...fields,
  };
}

const lodge = (fields: Partial<Activity> = {}) =>
  plan({
    title: "Check in at Field Guide Lodge",
    category: "lodging",
    status: "booked",
    confirmation: "FG-2231",
    day: "2027-01-01",
    end_day: "2027-01-03",
    start_time: "15:00",
    end_time: "11:00",
    ...fields,
  });

/** One plan on every day, so the open-day check stays quiet unless a test wants it. */
const everyDay = () => [
  plan({ title: "Walk the village", day: "2027-01-01" }),
  plan({ title: "Snowshoe loop", day: "2027-01-02" }),
  plan({ title: "Drive home", day: "2027-01-03", category: "travel" }),
];

const kinds = (activities: Activity[], options = {}) =>
  checkTrip(trip, activities, options).map((finding) => finding.kind);

const only = (activities: Activity[], kind: TripCheckKind) =>
  checkTrip(trip, activities).filter((finding) => finding.kind === kind);

describe("checkTrip", () => {
  it("says nothing about a trip with no plans yet", () => {
    expect(checkTrip(trip, [])).toEqual([]);
    expect(
      checkTrip(trip, [plan({ title: "Maybe a spa", status: "idea" })]),
    ).toEqual([]);
  });

  it("finds nothing wrong with a covered, tidy trip", () => {
    expect(checkTrip(trip, [lodge(), ...everyDay()])).toEqual([]);
  });

  it("notices when no stay is on the plan at all", () => {
    const [finding] = only(everyDay(), "no-stay");
    expect(finding.text).toBe("Nowhere to stay is on the plan yet.");
    expect(finding.weight).toBe("fix");
    expect(finding.day).toBeNull();
  });

  it("names the nights a stay does not cover, and never the last day", () => {
    const [finding] = only(
      [lodge({ end_day: "2027-01-02" }), ...everyDay()],
      "no-stay",
    );
    expect(finding.text).toBe("No stay yet for the night of Sat, Jan 2.");
    expect(finding.day).toBe("2027-01-02");
  });

  it("counts a skipped stay, or one that is only an idea, as no bed", () => {
    for (const status of ["skipped", "idea"] as const) {
      const plans = [lodge({ status }), ...everyDay()];
      expect(only(plans, "no-stay")).toHaveLength(1);
      expect(nightsWithoutAStay(["2027-01-01", "2027-01-02"], plans)).toEqual([
        "2027-01-01",
        "2027-01-02",
      ]);
    }
  });

  it("says a run of nights by its first and last", () => {
    const long = { start_date: "2027-06-15", end_date: "2027-07-04" };
    const [finding] = checkTrip(long, [
      lodge({ day: "2027-06-15", end_day: "2027-06-19" }),
    ]).filter(({ kind }) => kind === "no-stay");
    expect(finding).toMatchObject({
      text: "No stay yet for 15 nights: Jun 19 to Jul 3.",
      title: null,
      short: "No stay for 15 nights",
      detail: "Jun 19 to Jul 3",
    });
  });

  it("takes a stay with no check-out day to cover its own night", () => {
    const [finding] = only(
      [lodge({ end_day: null }), ...everyDay()],
      "no-stay",
    );
    expect(finding.text).toBe("No stay yet for the night of Sat, Jan 2.");
  });

  it("does not ask for a stay on a day trip", () => {
    const dayTrip = { start_date: "2027-01-01", end_date: "2027-01-01" };
    expect(checkTrip(dayTrip, [plan({ title: "Ski day" })])).toEqual([]);
  });

  it("finds two plans at the same time", () => {
    const [finding] = only(
      [
        lodge(),
        ...everyDay(),
        plan({
          title: "Ski lesson",
          status: "booked",
          confirmation: "A1",
          start_time: "10:00",
        }),
        plan({ title: "Brunch", category: "food", start_time: "10:00" }),
      ],
      "clash",
    );
    expect(finding.text).toBe(
      "Ski lesson and Brunch are both at 10 AM on Fri, Jan 1.",
    );
    expect(finding.planIds).toHaveLength(2);
  });

  it("finds a plan that starts before the one before it ends", () => {
    const [finding] = only(
      [
        lodge(),
        ...everyDay(),
        plan({ title: "Skiing", start_time: "13:00", end_time: "17:30" }),
        plan({
          title: "Early dinner",
          category: "food",
          status: "booked",
          confirmation: "T9",
          start_time: "17:00",
        }),
      ],
      "clash",
    );
    expect(finding.text).toBe(
      "Early dinner starts at 5 PM, while Skiing runs until 5:30 PM.",
    );
  });

  it("does not call back-to-back plans a clash, or a check-in a span", () => {
    expect(
      kinds([
        lodge(),
        ...everyDay(),
        plan({ title: "Skiing", start_time: "13:00", end_time: "16:00" }),
        plan({ title: "Hot chocolate", category: "food", start_time: "16:00" }),
      ]),
    ).toEqual([]);
  });

  it("finds a leave-by time that falls inside the plan before", () => {
    const [finding] = only(
      [
        lodge(),
        ...everyDay(),
        plan({ title: "Skiing", start_time: "13:00", end_time: "17:00" }),
        plan({
          title: "Dinner",
          category: "food",
          status: "booked",
          confirmation: "T9",
          start_time: "17:30",
          leave_at: "16:45",
        }),
      ],
      "tight",
    );
    expect(finding.text).toBe(
      "Leaving for Dinner is set for 4:45 PM, but Skiing runs until 5 PM.",
    );
  });

  it("finds a gap shorter than the travel it has to hold", () => {
    const [finding] = only(
      [
        lodge(),
        ...everyDay(),
        plan({ title: "Skiing", start_time: "13:00", end_time: "17:00" }),
        plan({
          title: "Dinner",
          category: "food",
          status: "booked",
          confirmation: "T9",
          start_time: "17:15",
          travel_minutes: 25,
        }),
      ],
      "tight",
    );
    expect(finding.text).toBe(
      "Skiing ends at 5 PM and Dinner starts at 5:15 PM, with 25 min of travel between them.",
    );
  });

  it("finds a booking with no code, and one with no time", () => {
    const found = checkTrip(trip, [
      lodge({ confirmation: " " }),
      ...everyDay(),
      plan({ title: "Sleigh ride", status: "booked", confirmation: "S-7" }),
    ]);
    expect(found.map((finding) => finding.text)).toEqual([
      "Sleigh ride is booked, with no time on it.",
      "Check in at Field Guide Lodge is booked, with no confirmation code saved.",
    ]);
  });

  it("finds a ticket that is not in hand, once", () => {
    const found = checkTrip(trip, [
      lodge(),
      ...everyDay(),
      plan({ title: "Ski day", entry: "Lift ticket", start_time: "09:00" }),
      plan({
        title: "Museum tour",
        entry: "Pass",
        entry_ready: true,
        day: "2027-01-02",
      }),
    ]);
    expect(found.map((finding) => finding.text)).toEqual([
      "Lift ticket for Ski day is not in hand yet.",
    ]);
    expect(found[0].fix).toMatchObject({
      do: "ready",
      words: "Got it",
      done: "Lift ticket in hand",
    });
  });

  it("speaks of several tickets as several", () => {
    const [found] = checkTrip(trip, [
      lodge(),
      ...everyDay(),
      plan({ title: "Flight", entry: "Passports", start_time: "09:00" }),
    ]);
    expect(found.text).toBe("Passports for Flight are not in hand yet.");
    expect(found.fix?.words).toBe("Got them");
  });

  it("asks about an evening meal or a tour that is not marked booked", () => {
    const found = only(
      [
        lodge(),
        ...everyDay(),
        plan({
          title: "Dinner at Hen of the Wood",
          category: "food",
          start_time: "19:00",
        }),
        plan({ title: "Brewery tour", day: "2027-01-02" }),
        plan({
          title: "Ride to the rink",
          category: "travel",
          travel_mode: "ride",
          notes: "To confirm: a taxi, call ahead.",
          start_time: "09:00",
          day: "2027-01-02",
        }),
        plan({
          title: "Lunch at the lodge",
          category: "food",
          start_time: "12:30",
          day: "2027-01-02",
        }),
        plan({
          title: "Dinner in town",
          category: "food",
          status: "booked",
          confirmation: "R1",
          start_time: "19:00",
          day: "2027-01-02",
        }),
      ],
      "may-need-booking",
    );
    expect(found.map((finding) => finding.text)).toEqual([
      "Dinner at Hen of the Wood may need booking, and is not marked booked.",
      "Brewery tour may need booking, and is not marked booked.",
      "Ride to the rink may need booking, and is not marked booked.",
    ]);
  });

  it("notes a full day, without counting the stay or getting ready", () => {
    const busy = [
      "Breakfast",
      "Ski",
      "Lunch",
      "Ski more",
      "Spa hour",
      "Drinks",
      "Supper",
    ].map((title, index) =>
      plan({
        title,
        day: "2027-01-02",
        status: "booked",
        confirmation: "X",
        start_time: `${String(8 + index * 2).padStart(2, "0")}:00`,
      }),
    );
    const base = [
      lodge(),
      plan({ title: "Walk the village" }),
      plan({ title: "Drive home", day: "2027-01-03", category: "travel" }),
      plan({
        title: "Get ready",
        category: "downtime",
        day: "2027-01-02",
        start_time: "07:00",
      }),
    ];
    const [finding] = only([...base, ...busy], "full-day");
    expect(finding.text).toBe(
      "Sat, Jan 2 has 7 plans. Something may need to move.",
    );
    expect(only([...base, ...busy.slice(1)], "full-day")).toEqual([]);
  });

  it("notes the same plan twice on a day", () => {
    const [finding] = only(
      [lodge(), ...everyDay(), plan({ title: "walk the village " })],
      "twice",
    );
    expect(finding.text).toBe("Walk the village is on Fri, Jan 1 twice.");
  });

  it("notes plans with no place, and a stay with no address", () => {
    const found = checkTrip(trip, [
      lodge({ location: null }),
      ...everyDay(),
      plan({ title: "Sledding", location: null }),
      plan({
        title: "Photo at the covered bridge",
        category: "photo",
        location: " ",
        day: "2027-01-02",
      }),
      plan({ title: "Nap", category: "downtime", location: null }),
    ]).filter((finding) => finding.kind === "no-place");
    expect(found.map((finding) => finding.text)).toEqual([
      "2 plans have no place yet, so there is no travel time for them.",
      "Check in at Field Guide Lodge has no address, so travel times from it are missing.",
    ]);
  });

  it("notes the open days in one line", () => {
    const [finding] = only(
      [lodge(), plan({ title: "Walk the village" })],
      "open-day",
    );
    expect(finding.text).toBe(
      "Nothing is planned yet for Sat, Jan 2 and Sun, Jan 3.",
    );
  });

  it("leaves ideas and skipped plans out of every check", () => {
    expect(
      kinds([
        lodge(),
        ...everyDay(),
        plan({ title: "Ski lesson", status: "idea", start_time: "10:00" }),
        plan({
          title: "Brunch",
          status: "skipped",
          category: "food",
          start_time: "10:00",
        }),
      ]),
    ).toEqual([]);
  });

  it("puts what needs fixing first, then what to look at, then notes", () => {
    const found = checkTrip(trip, [
      plan({ title: "Walk the village" }),
      plan({
        title: "Sleigh ride",
        status: "booked",
        confirmation: "S-7",
        entry: "Tickets",
        day: "2027-01-02",
        start_time: "16:00",
      }),
    ]);
    expect(found.map((finding) => finding.weight)).toEqual([
      "fix",
      "look",
      "note",
    ]);
    expect(tripCheckLine(found)).toBe("2 things to look at before you go.");
  });

  it("can leave out the days already behind", () => {
    const activities = [
      lodge({ confirmation: null }),
      ...everyDay(),
      plan({ title: "Sleigh ride", status: "booked", day: "2027-01-02" }),
    ];
    expect(kinds(activities, { from: "2027-01-02" })).toEqual([
      "no-time",
      "no-code",
    ]);
    expect(
      checkTrip(trip, activities, { from: "2027-01-02" }).map(
        (finding) => finding.planIds.length,
      ),
    ).toEqual([1, 1]);
  });
});

describe("tripCheckLine", () => {
  it("is calm when only notes are left", () => {
    expect(tripCheckLine([])).toBe("Nothing needs fixing.");
    const notes = checkTrip(trip, [
      lodge(),
      plan({ title: "Walk the village" }),
    ]);
    expect(tripCheckLine(notes)).toBe("Nothing needs fixing.");
  });
});
