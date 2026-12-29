import { describe, expect, it } from "vitest";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { trackFor } from "./track";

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
  trackFor(...args).map(({ at, label }) => `${at} ${label}`);

describe("trackFor", () => {
  it("runs from getting ready, through leaving, to the plan", () => {
    expect(words(plan({}), timing)).toEqual([
      "18:50 Get ready",
      "19:35 Leave, 18 min",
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

  it("arrives at anything that is not a meal", () => {
    const skiing = plan({ title: "Skiing", category: "activity" });
    expect(words(skiing, { ...timing, getReadyBy: null })).toEqual([
      "19:35 Leave, 18 min",
      "20:00 Arrive",
    ]);
  });

  it("follows a journey to where it ends", () => {
    const train = plan({
      title: "Train to Essex Junction",
      category: "travel",
      start_time: "11:30",
      end_time: "19:54",
    });
    expect(words(train, undefined)).toEqual(["11:30 Departs", "19:54 Arrives"]);
  });

  it("runs a stay from check-in to check-out", () => {
    const stay = plan({
      title: "Trapp Family Lodge",
      category: "lodging",
      start_time: "16:00",
      end_time: "11:00",
      end_day: "2027-01-03",
    });
    expect(words(stay, undefined)).toEqual([
      "16:00 Check in",
      "11:00 Check out Sun",
    ]);
  });

  it("draws no path for one time, no time, or getting up", () => {
    expect(trackFor(plan({}), undefined)).toEqual([]);
    expect(trackFor(plan({ start_time: null }), timing)).toEqual([]);
    expect(
      trackFor(plan({ title: "Wake up", category: "downtime" }), timing),
    ).toEqual([]);
  });
});
