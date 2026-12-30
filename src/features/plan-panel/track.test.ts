import { describe, expect, it } from "vitest";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { howFar, trackFor } from "./track";

const plan = (fields: Partial<Activity>) =>
  ({
    id: "plan",
    title: "Dinner at Doc Ponds",
    category: "food",
    status: "planned",
    day: "2027-01-02",
    start_time: "20:00",
    end_time: null,
    end_day: null,
    location: null,
    arrives_at: null,
    goes_to: null,
    travel_mode: null,
    ...fields,
  }) as Activity;

const timing: PlanTiming = {
  travelMinutes: 18,
  guess: false,
  spareMinutes: 10,
  departs: null,
  from: "the lodge",
  leaveBy: "19:35",
  getReadyBy: "18:50",
  changing: false,
  mode: "drive",
  locked: false,
};

const words = (...args: Parameters<typeof trackFor>) =>
  trackFor(...args).map(({ at, day, label, gap }) =>
    [day, at, label, gap && `(${gap})`].filter(Boolean).join(" "),
  );

const train = plan({
  title: "Train to New York",
  category: "travel",
  start_time: "10:10",
  end_time: "14:05",
  location: "South Station, 700 Atlantic Ave, Boston",
  arrives_at: "Moynihan Train Hall",
});

describe("trackFor", () => {
  it("runs from getting ready, through leaving, to the plan", () => {
    expect(words(plan({}), timing)).toEqual([
      "18:50 Get ready",
      "19:35 Leave",
      "20:00 Dinner",
    ]);
  });

  it("calls a change of outfit a change", () => {
    expect(words(plan({}), { ...timing, changing: true })[0]).toBe(
      "18:50 Get changed",
    );
  });

  it("goes by the traveller's own time to get ready", () => {
    const none = { ...timing, getReadyBy: null };
    expect(words(plan({}), none, "18:30")[0]).toBe("18:30 Get ready");
  });

  it("keeps to its own times once it is over", () => {
    const dinner = plan({ end_time: "22:00" });
    expect(words(dinner, timing, "18:30", true)).toEqual([
      "20:00 Dinner",
      "22:00 Ends",
    ]);
  });

  it("names the day when it ends the morning after", () => {
    const party = plan({ category: "activity", end_time: "00:30" });
    expect(words(party)[1]).toBe("Sun 00:30 Ends");
  });

  it("puts the airport of a flight under its arrival, and no length", () => {
    const flight = plan({
      title: "Flight to Seattle",
      category: "travel",
      travel_mode: "plane",
      start_time: "08:10",
      end_time: "11:35",
      location: "Seattle-Tacoma International Airport, WA",
    });
    expect(words(flight)).toEqual([
      "08:10 Departs",
      "11:35 Seattle-Tacoma International Airport",
    ]);
  });

  it("follows a train from station to station", () => {
    expect(words(train)).toEqual([
      "10:10 South Station (3 hr 55 min)",
      "14:05 Moynihan Train Hall",
    ]);
    expect(words(train, { ...timing, leaveBy: "09:30" })[0]).toBe(
      "09:30 Leave",
    );
  });

  it("ends a drive at its place", () => {
    const drive = plan({
      title: "Drive to Stowe",
      category: "travel",
      start_time: "09:00",
      end_time: "12:20",
      location: "Fieldstone Lodge, Stowe",
    });
    expect(words(drive)).toEqual([
      "09:00 Leave (3 hr 20 min)",
      "12:20 Fieldstone Lodge",
    ]);
  });

  it("says that it arrives, when the one hour known is that of arriving", () => {
    const bus = { category: "travel", travel_mode: "bus" } as const;
    expect(
      trackFor(
        plan({ ...bus, title: "Bus arrives in Troy", start_time: "14:40:00" }),
      ).map(({ label }) => label),
    ).toEqual(["Arrives"]);
    expect(
      trackFor(
        plan({ ...bus, title: "Bus to Troy", start_time: "14:40:00" }),
      ).map(({ label }) => label),
    ).toEqual(["Departs"]);
  });

  it("runs a stay from check-in to check-out", () => {
    const stay = plan({
      title: "Trapp Family Lodge",
      category: "lodging",
      start_time: "15:00",
      end_time: "11:30",
      day: "2027-01-01",
      end_day: "2027-01-03",
    });
    expect(words(stay)).toEqual([
      "Fri 15:00 Check in (2 nights)",
      "Sun 11:30 Check out",
    ]);
    expect(words({ ...stay, end_time: null })).toEqual([
      "Fri 15:00 Check in, 2 nights",
    ]);
  });

  it("shows one time alone, and none for a plan without", () => {
    expect(words(plan({}))).toEqual(["20:00 Dinner"]);
    expect(words(plan({ title: "Wake up", category: "downtime" }))).toEqual([
      "20:00 Wake up",
    ]);
    expect(trackFor(plan({ start_time: null }), timing)).toEqual([]);
  });

  it("shows when a journey gets in, when that is all there is", () => {
    const { arrives_at, location } = train;
    const coach = { title: "Coach north", category: "travel" } as const;
    expect(
      words(
        plan({
          ...coach,
          location,
          arrives_at,
          start_time: null,
          end_time: "14:40",
        }),
      ),
    ).toEqual(["14:40 Arrives"]);
  });
});

describe("howFar", () => {
  const at = (minutes: number, today = "2027-01-02") => ({ today, minutes });
  const stops = trackFor(train);

  it("is halfway when half the ride is gone", () => {
    expect(howFar(train, stops, at(10 * 60 + 10))).toBe(0);
    expect(howFar(train, stops, at(12 * 60 + 7))).toBeCloseTo(0.5, 1);
  });

  it("is nowhere before, after, or on another day", () => {
    expect(howFar(train, stops, at(9 * 60))).toBeNull();
    expect(howFar(train, stops, at(15 * 60))).toBeNull();
    expect(howFar(train, stops, at(12 * 60, "2027-01-03"))).toBeNull();
    expect(howFar(train, stops, null)).toBeNull();
  });

  it("goes on past midnight", () => {
    const party = plan({ start_time: "23:00", end_time: "01:00" });
    const late = trackFor(party);
    expect(howFar(party, late, at(30, "2027-01-03"))).toBeCloseTo(0.75);
  });
});
