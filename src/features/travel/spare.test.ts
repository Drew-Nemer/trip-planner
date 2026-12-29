import { describe, expect, it } from "vitest";
import { plan as testPlan } from "@/features/itinerary/test-plans";
import type { Activity } from "@/lib/database.types";
import { type Conditions, departsBy, reachedBy, spareFor } from "./spare";
import { journeyWords, planTimings } from "./timing";

const DAY = "2027-01-02";
const plan = (fields: Partial<Activity>) =>
  testPlan({ title: "Plan", day: DAY, ...fields });
const travel = (title: string, fields: Partial<Activity> = {}) =>
  plan({ title, category: "travel", start_time: "12:00", ...fields });
const snow: Conditions = { snowyDays: new Set([DAY]), abroad: new Set() };

describe("spareFor", () => {
  const dinner = plan({ title: "Dinner at Harrison's", start_time: "19:00" });

  it("suits the way they go", () => {
    expect(spareFor(dinner, "walk")).toBe(5);
    expect(spareFor(dinner, "drive")).toBe(10);
    expect(spareFor({ ...dinner, travel_mode: "walk" }, "drive")).toBe(5);
  });

  it("leaves more for a car in the snow, and not for a walk", () => {
    expect(spareFor(dinner, "drive", snow)).toBe(20);
    expect(spareFor(dinner, "ride", snow)).toBe(20);
    expect(spareFor(dinner, "walk", snow)).toBe(5);
    expect(spareFor({ ...dinner, day: "2027-01-03" }, "drive", snow)).toBe(10);
  });

  it("is there ahead of a train or a flight", () => {
    expect(spareFor(travel("Train to Burlington"), "drive")).toBe(30);
    expect(spareFor(travel("Train to Burlington"), "drive", snow)).toBe(40);
    const flight = travel("Flight to Rome");
    expect(spareFor(flight, "ride")).toBe(120);
    const abroad = {
      snowyDays: new Set<string>(),
      abroad: new Set([flight.id]),
    };
    expect(spareFor(flight, "ride", abroad)).toBe(180);
    expect(spareFor(travel("Metro to the museum"), "walk")).toBe(5);
  });

  it("keeps what somebody picked, nothing included", () => {
    expect(spareFor({ ...dinner, spare_minutes: 25 }, "drive", snow)).toBe(25);
    expect(spareFor({ ...dinner, spare_minutes: 0 }, "drive", snow)).toBe(0);
  });

  it("asks for nothing on the way back to the hotel", () => {
    const back = plan({ title: "Back to the lodge", category: "travel" });
    expect(spareFor(back, "drive")).toBe(0);
  });
});

describe("how a train is reached", () => {
  it("is the usual way, whatever the journey itself goes by", () => {
    const train = travel("Amtrak home", { travel_mode: "train" });
    expect(departsBy(train)).toBe("train");
    expect(reachedBy(train, "drive")).toBe("drive");
    expect(departsBy(travel("Drive to the coast"))).toBeNull();
  });

  it("gets a drive to the station and the wait there", () => {
    const timing = (fields: Partial<Activity>) => {
      const train = travel("Train to Burlington", {
        travel_mode: "train",
        ...fields,
      });
      return planTimings([train], new Map(), 45, new Map()).get(train.id);
    };
    const known = timing({ travel_minutes: 25 });
    expect(known).toMatchObject({ leaveBy: "11:05", departs: "train" });
    expect(known && journeyWords(known)).toBe(
      "25 min drive + 30 min at the station",
    );
    expect(timing({ travel_minutes: 25, spare_minutes: 60 })?.leaveBy).toBe(
      "10:35",
    );
  });
});

describe("a walk", () => {
  const lodge = plan({
    title: "Pine Lodge",
    category: "lodging",
    day: "2027-01-01",
    end_day: "2027-01-03",
    lat: 44.4654,
    lon: -72.6874,
  });
  const cafe = plan({ start_time: "09:00", lat: 44.47, lon: -72.6874 });

  it("is guessed from the distance, and says so", () => {
    const timing = planTimings([lodge, cafe], new Map(), 45, new Map(), "walk");
    const walk = timing.get(cafe.id);
    expect(walk).toMatchObject({
      travelMinutes: 9,
      guess: true,
      leaveBy: "08:45",
    });
    expect(walk && journeyWords(walk, walk.from)).toBe(
      "about 9 min on foot from Pine Lodge + 5 min to spare",
    );
  });
});

describe("a time to leave that is locked in", () => {
  it("never moves, and shows what is left over when that is known", () => {
    const timing = (fields: Partial<Activity>, conditions?: Conditions) => {
      const dinner = plan({
        start_time: "19:00",
        leave_at: "18:10",
        ...fields,
      });
      return planTimings(
        [dinner],
        new Map(),
        45,
        new Map(),
        "drive",
        null,
        conditions,
      ).get(dinner.id);
    };
    expect(timing({}, snow)).toMatchObject({
      leaveBy: "18:10",
      travelMinutes: 50,
      spareMinutes: null,
    });
    expect(timing({ travel_minutes: 35, spare_minutes: 60 })).toMatchObject({
      leaveBy: "18:10",
      spareMinutes: 15,
    });
  });
});
