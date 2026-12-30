import { describe, expect, it } from "vitest";
import {
  dinner,
  FRI,
  lodge,
  MON,
  plan,
  SAT,
  SUN,
  skating,
  TRIP,
} from "@/features/itinerary/test-plans";
import type { Activity } from "@/lib/database.types";
import { namesShown, type SummaryLine, summaryOf } from "./summary";

type Facts = Parameters<typeof summaryOf>[0];

const way = (title: string, day: string, fields: Partial<Activity> = {}) =>
  plan({ title, category: "travel", day, ...fields });

/** Each line as it is read: "Staying: Pine Lodge", "Sat: Skating, Dinner". */
const read = (line: SummaryLine) =>
  line.is === "day"
    ? `${line.day}: ${line.names.map(({ title }) => title).join(", ") || line.says}`
    : `${line.label}: ${line.is === "plan" ? line.plan.title : `? ${line.says}`}`;
const linesOf = (plans: Activity[], facts: Partial<Facts> = {}) =>
  summaryOf({ trip: TRIP, places: [], plans, ...facts });
const told = (plans: Activity[], facts?: Partial<Facts>) =>
  linesOf(plans, facts).map(read);

const bus = () => way("Bus to Lakeview", FRI, { start_time: "09:00" });
const home = () => way("Bus home", MON, { start_time: "15:00" });

describe("the trip in a few lines", () => {
  it("shows an empty trip as what is still open, and its free days", () => {
    expect(told([])).toEqual([
      "Getting there: ? Not planned yet",
      "Staying: ? Not planned yet",
      `${FRI}: Free`,
      `${SAT}: Free`,
      `${SUN}: Free`,
      `${MON}: Free`,
      "Going home: ? Not planned yet",
    ]);
  });

  it("tells the way there, the bed, the days and the way home", () => {
    expect(told([home(), dinner(), skating(), lodge(), bus()])).toEqual([
      "Getting there: Bus to Lakeview",
      "Staying: Check in at Pine Lodge",
      `${FRI}: Travel day`,
      `${SAT}: Skating, Dinner`,
      `${SUN}: Free`,
      `${MON}: Travel day`,
      "Going home: Bus home",
    ]);
  });

  it("leaves getting up and riding across town to the unfolded day", () => {
    const wakeUp = plan({
      title: "Wake up",
      category: "downtime",
      start_time: "07:00",
    });
    const ride = way("Shuttle to the rink", SAT, { start_time: "17:00" });
    const back = way("Back to the lodge", SAT, { start_time: "21:00" });
    const day = linesOf([wakeUp, ride, skating(), back, lodge()]).find(
      ({ key }) => key === SAT,
    );
    expect(day && read(day)).toBe(`${SAT}: Skating`);
    expect(day?.is === "day" && day.plans.map(({ title }) => title)).toEqual([
      "Wake up",
      "Shuttle to the rink",
      "Skating",
      "Back to the lodge",
    ]);
  });

  it("keeps two journeys together, and the drive to dinner out of them", () => {
    const flight = way("Flight to Lakeview", FRI, { start_time: "08:00" });
    const train = way("Train from the airport", FRI, { start_time: "12:00" });
    const lines = told([
      flight,
      train,
      lodge(),
      dinner({ day: FRI }),
      way("Drive to the lookout", FRI, { start_time: "21:00" }),
    ]);
    expect(lines.slice(0, 3)).toEqual([
      "Getting there: Flight to Lakeview",
      "Getting there: Train from the airport",
      "Staying: Check in at Pine Lodge",
    ]);
  });

  it("asks for each night without a bed, in its place", () => {
    const stays = [lodge({ end_day: SAT }), lodge({ title: "Inn", day: SUN })];
    expect(told(stays).filter((line) => line.startsWith("Staying"))).toEqual([
      "Staying: Check in at Pine Lodge",
      "Staying: Inn",
      "Staying: ? No bed for Sat night",
    ]);
  });

  it("goes from place to place", () => {
    const places = [
      { name: "Lakeview, Maine", from: FRI, to: SAT },
      { name: "Eastport, Maine", from: SUN, to: MON },
    ];
    const plans = [
      bus(),
      lodge({ end_day: SUN }),
      way("Ferry to Eastport", SUN, { start_time: "10:00" }),
      lodge({ title: "Harbor Inn", day: SUN }),
      home(),
    ];
    expect(told(plans, { places })).toEqual([
      "Getting there: Bus to Lakeview",
      "Staying: Check in at Pine Lodge",
      `${FRI}: Travel day`,
      `${SAT}: Free`,
      "To Eastport: Ferry to Eastport",
      "Staying: Harbor Inn",
      `${SUN}: Travel day`,
      `${MON}: Travel day`,
      "Going home: Bus home",
    ]);
    const without = plans.filter(({ title }) => !title.startsWith("Ferry"));
    expect(told(without, { places })).toContain(
      "To Eastport: ? Not planned yet",
    );
  });

  it("asks no more for what somebody said is fine", () => {
    const fine = [
      { kind: "no-stay", key: "no-stay" },
      { kind: "no-way", key: "no-way:home" },
    ] as Facts["fine"];
    const open = told([], { fine }).filter((line) => line.includes("?"));
    expect(open).toEqual(["Getting there: ? Not planned yet"]);
  });

  it("leaves out ideas without a day and what was skipped, not a maybe", () => {
    const lines = told([
      skating({ on_shelf: true }),
      dinner({ status: "skipped" }),
      plan({ title: "Sleigh ride", status: "idea" }),
    ]);
    expect(lines).toContain(`${SAT}: Sleigh ride`);
  });

  it("keeps a day outside the dates that has plans of its own", () => {
    const early = dinner({ day: "2027-03-04" });
    expect(told([early])).toContain("2027-03-04: Dinner");
    expect(told([way("Night train", "2027-03-04"), lodge()])[0]).toBe(
      "Getting there: Night train",
    );
  });
});

it("shows four names of a day, and how many more", () => {
  expect(namesShown([1, 2, 3, 4])).toEqual({ shown: [1, 2, 3, 4], more: [] });
  expect(namesShown([1, 2, 3, 4, 5, 6]).more).toEqual([5, 6]);
});
