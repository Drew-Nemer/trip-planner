import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { buildItinerary, byTime, stayPhrase } from "./days";

const trip = { start_date: "2027-01-01", end_date: "2027-01-03" };

const plan = (fields: Partial<Activity>): Activity =>
  ({
    id: fields.title ?? "plan",
    title: "Plan",
    category: "activity",
    status: "planned",
    day: "2027-01-01",
    start_time: null,
    end_time: null,
    end_day: null,
    created_at: "2026-12-28T00:00:00Z",
    ...fields,
  }) as Activity;

describe("buildItinerary", () => {
  it("shows every day of the trip, even an empty one", () => {
    expect(buildItinerary(trip, []).map(({ day }) => day)).toEqual([
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });

  it("adds a day outside the trip that has a plan on it", () => {
    const days = buildItinerary(trip, [
      plan({ title: "Train up", day: "2026-12-31" }),
    ]);
    expect(days[0].day).toBe("2026-12-31");
    expect(days).toHaveLength(4);
  });

  it("shows the check-out day of a stay that ends after the trip", () => {
    const stay = plan({
      title: "Fieldstone Lodge",
      category: "lodging",
      day: "2027-01-02",
      end_day: "2027-01-04",
    });
    const days = buildItinerary(trip, [stay]);
    const last = days.at(-1);
    expect(last?.day).toBe("2027-01-04");
    expect(last?.checkingOut).toEqual([stay]);
    // Sleeping there on the 2nd and 3rd, not on the day they leave.
    expect(
      days.filter((day) => day.staying.length > 0).map((d) => d.day),
    ).toEqual(["2027-01-02", "2027-01-03"]);
  });

  it("has nobody sleep in a stay that was skipped", () => {
    const stay = plan({
      category: "lodging",
      day: "2027-01-01",
      end_day: "2027-01-03",
      status: "skipped",
    });
    const days = buildItinerary(trip, [stay]);
    expect(days[0].activities).toEqual([stay]);
    expect(
      days.flatMap(({ staying, checkingOut }) => [...staying, ...checkingOut]),
    ).toEqual([]);
  });
});

describe("byTime", () => {
  const order = (...plans: Partial<Activity>[]) =>
    plans
      .map(plan)
      .sort(byTime)
      .map(({ title }) => title);

  it("puts a plan without a time where it was placed", () => {
    expect(
      order(
        { title: "Lunch", start_time: "12:30:00" },
        { title: "Photos", place_at: 690 },
        { title: "Skiing", start_time: "09:00:00" },
      ),
    ).toEqual(["Skiing", "Photos", "Lunch"]);
  });

  it("leaves one that was never placed at the end of the day", () => {
    expect(
      order(
        { title: "Souvenirs", place_at: null },
        { title: "Dinner", start_time: "19:30:00" },
        { title: "Photos", place_at: 1300 },
      ),
    ).toEqual(["Dinner", "Photos", "Souvenirs"]);
  });

  it("lets a real time go first at the same minute", () => {
    expect(
      order(
        { title: "Photos", place_at: 750 },
        { title: "Lunch", start_time: "12:30:00" },
      ),
    ).toEqual(["Lunch", "Photos"]);
  });
});

describe("stayPhrase", () => {
  it("uses the stay's name", () => {
    expect(stayPhrase("Check in at the Fieldstone Lodge")).toBe(
      "Fieldstone Lodge",
    );
  });

  it("uses a plain phrase for a stay that was never named", () => {
    expect(stayPhrase("Place to stay")).toBe("where you’re staying");
  });
});
