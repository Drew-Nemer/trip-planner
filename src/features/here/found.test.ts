import { describe, expect, it } from "vitest";
import { idOf } from "@/features/leaving/asking";
import { leavingsOf } from "@/features/leaving/leavings";
import type { Said } from "@/features/leaving/steps";
import { whereInDay } from "@/features/now/where";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { answeredOn, foundAt, wantsHere } from "./found";

const plan = (id: string, day: string, over: Partial<Activity>) =>
  ({
    id,
    title: id,
    category: "activity",
    status: "planned",
    day,
    start_time: null,
    end_time: null,
    end_day: null,
    leave_at: null,
    location: null,
    located_as: `${id}, Stowe`,
    lat: null,
    lon: null,
    arrives_at: null,
    travel_mode: null,
    travel_minutes: null,
    confirmation: null,
    goes_to: null,
    on_shelf: false,
    created_at: "2026-12-01T00:00:00Z",
    ...over,
  }) as Activity;

const FRI = "2027-01-01";
const SAT = "2027-01-02";
const trip = { start_date: FRI, end_date: SAT };

const lodge = plan("Pine Lodge", FRI, {
  category: "lodging",
  start_time: "15:00:00",
  end_day: SAT,
  end_time: "11:00:00",
  lat: 44,
  lon: -72.7,
});
const lesson = plan("Ski lesson", SAT, {
  status: "booked",
  start_time: "13:00:00",
  end_time: "15:00:00",
  lat: 44.1,
  lon: -72.7,
});
const train = plan("Train home", SAT, {
  category: "travel",
  status: "booked",
  start_time: "17:00:00",
  end_time: "20:00:00",
  lat: 44.2,
  lon: -72.7,
});
const all = [lodge, lesson, train];
const near = ({ lat, lon }: Activity) => ({
  lat: lat as number,
  lon: lon as number,
  accuracy: 30,
  moving: false,
});

function facts(
  now: string,
  { plans = all, said = [] as Said[], timings = new Map() } = {},
) {
  return {
    plans,
    leavings: leavingsOf(trip, plans).map((one) => ({ ...one, done: false })),
    said,
    now,
    where: whereInDay({ trip, plans, timings, now }),
    townOn: () => "Stowe",
  };
}

function finds(now: string, at: Activity, options = {}) {
  const found = foundAt(near(at), facts(now, options));
  return found && `${found.step} ${found.plan.id}`;
}

describe("what the phone finds out by itself", () => {
  it("is being checked in, from an hour before", () => {
    expect(finds(`${FRI}T13:59`, lodge)).toBe(null);
    expect(finds(`${FRI}T14:00`, lodge)).toBe("check-in Pine Lodge");
    expect(finds(`${FRI}T15:20`, lodge)).toBe("check-in Pine Lodge");
    expect(finds(`${FRI}T15:20`, lesson)).toBe(null);
  });
  it("is being out of the room, once it is time and they are away", () => {
    expect(finds(`${SAT}T10:50`, lesson)).toBe(null);
    expect(finds(`${SAT}T11:05`, lodge)).toBe(null);
    expect(finds(`${SAT}T11:05`, lesson)).toBe("check-out Pine Lodge");
  });
  it("is being at a booked place around its time", () => {
    expect(finds(`${SAT}T12:40`, lesson)).toBe(null);
    expect(finds(`${SAT}T12:45`, lesson)).toBe("here Ski lesson");
    expect(finds(`${SAT}T13:40`, lesson)).toBe(null);
  });
  it("is nothing about a train, whose pin is where it leaves from", () => {
    expect(finds(`${SAT}T20:10`, train)).toBe(null);
  });
  it("is nothing once it was said, or with a pin on the town", () => {
    const said: Said[] = [
      { leave_on: FRI, plan_id: lodge.id, step: "check-in" },
    ];
    expect(finds(`${FRI}T15:20`, lodge, { said })).toBe(null);
    const plans = [{ ...lodge, located_as: "Stowe, Vermont" }];
    expect(finds(`${FRI}T15:20`, lodge, { plans })).toBe(null);
  });
  it("is nothing again once it was said and taken back, on any phone", () => {
    const said: Said[] = [
      { leave_on: FRI, plan_id: lodge.id, step: "check-in" },
    ];
    const past = answeredOn(FRI, facts(`${FRI}T15:20`, { said }));
    const now = facts(`${FRI}T15:21`);
    const found = foundAt(near(lodge), now);
    expect(past).toEqual([found && idOf(found)]);
    expect(foundAt(near(lodge), now, (id) => past.includes(id))).toBe(null);
    expect(answeredOn(FRI, now)).toEqual([]);
    expect(foundAt(null, now)).toBe(null);
  });
});

describe("asking the phone where it is", () => {
  it("waits until that can say something", () => {
    expect(wantsHere(facts(`${FRI}T09:00`))).toBe(false);
    expect(wantsHere(facts(`${FRI}T14:30`))).toBe(true);
    const said: Said[] = [
      { leave_on: FRI, plan_id: lodge.id, step: "check-in" },
    ];
    expect(wantsHere(facts(`${FRI}T14:30`, { said }))).toBe(false);
  });
  it("goes on after checking out, until the last look is over", () => {
    const said: Said[] = [
      { leave_on: SAT, plan_id: lodge.id, step: "check-out" },
    ];
    const plans = [lodge];
    expect(wantsHere(facts(`${SAT}T11:20`, { plans, said }))).toBe(true);
    expect(wantsHere(facts(`${SAT}T13:00`, { plans, said }))).toBe(false);
    const nowhere = [{ ...lodge, located_as: "Stowe, Vermont" }];
    expect(wantsHere(facts(`${SAT}T11:20`, { plans: nowhere, said }))).toBe(
      false,
    );
  });
  it("starts some hours before they have to set off", () => {
    const timings = new Map([
      [lesson.id, { mode: "drive", travelMinutes: 20, leaveBy: "12:30" }],
    ]) as unknown as Map<string, PlanTiming>;
    const plans = [lesson];
    expect(wantsHere(facts(`${SAT}T09:00`, { plans, timings }))).toBe(false);
    expect(wantsHere(facts(`${SAT}T09:30`, { plans, timings }))).toBe(true);
  });
});
