import { describe, expect, it } from "vitest";
import {
  dinner,
  FRI,
  lodge,
  MON,
  plan,
  SAT,
  SUN,
  TRIP,
} from "@/features/itinerary/test-plans";
import { checkTrip } from "@/features/itinerary/trip-check";
import type { Activity } from "@/lib/database.types";
import { openPoints } from "./open-points";
import type { StepPlace } from "./steps";

/** Finds what is open the way the app does, some of it called fine. */
function open(
  plans: Activity[],
  {
    trip = TRIP,
    places = [] as StepPlace[],
    isFine = (_kind: string): boolean => false,
  } = {},
) {
  const all = checkTrip(trip, plans);
  return openPoints({
    trip,
    places,
    plans,
    findings: all.filter(({ kind }) => !isFine(kind)),
    fine: all.filter(({ kind }) => isFine(kind)),
  });
}
const said = (...facts: Parameters<typeof open>) =>
  open(...facts).map(({ title, about }) => [title, about]);

const coach = (fields: Partial<Activity> = {}) =>
  plan({
    title: "Coach to Lakeview",
    category: "travel",
    travel_mode: "bus",
    status: "booked",
    confirmation: "C-1",
    day: FRI,
    start_time: "09:00",
    end_time: "13:00",
    ...fields,
  });
const home = (fields: Partial<Activity> = {}) =>
  coach({ title: "Coach home", day: MON, ...fields });

describe("what is still to settle", () => {
  it("is nothing on an empty trip, nor on one that is all set", () => {
    expect(said([])).toEqual([]);
    expect(said([plan({ title: "Skating", on_shelf: true })])).toEqual([]);
    expect(said([coach(), lodge(), home()])).toEqual([]);
  });

  it("names what isn't there first, and then the plans in their order", () => {
    const plans = [
      dinner({ title: "Dinner at The Copper Pot", day: SAT }),
      coach({ status: "planned", confirmation: null }),
    ];
    expect(said(plans)).toEqual([
      ["No bed yet", "Fri to Mon"],
      ["No way home yet", "Mon"],
      ["Coach to Lakeview", "Fri 9 AM, not booked yet"],
      [
        "Dinner at The Copper Pot",
        expect.stringMatching(/^Sat .+, not booked yet$/),
      ],
    ]);
  });

  it("opens the plus for what isn't there, and the plan for what is", () => {
    const [bed, back, dinnerOut] = open([coach(), dinner({ id: "d" })]);
    expect(bed).toMatchObject({
      is: "missing",
      id: `stay ${FRI}`,
      start: { day: FRI, stayUntil: MON },
    });
    expect(back).toMatchObject({ is: "missing", id: "home", kind: "home" });
    expect(dinnerOut).toMatchObject({ is: "plan", id: "open d" });
  });

  it("names the nights that have no bed", () => {
    const ways = [coach(), home()];
    expect(said([...ways, lodge({ end_day: SUN })])).toEqual([
      ["No bed for Sun night", null],
    ]);
    expect(said([...ways, lodge({ end_day: SAT })])).toEqual([
      ["No bed from Sat to Mon", null],
    ]);
  });

  it("names the next place, and dates where a weekday comes twice", () => {
    const trip = { start_date: FRI, end_date: "2027-03-18" };
    const places = [
      { name: "Lakeview", from: FRI, to: "2027-03-10" },
      { name: "Pine Hollow, VT", from: "2027-03-11", to: "2027-03-18" },
    ];
    const plans = [
      coach(),
      lodge({ end_day: "2027-03-17" }),
      home({ day: "2027-03-18", status: "planned", confirmation: null }),
    ];
    expect(said(plans, { trip, places })).toEqual([
      ["No way to Pine Hollow yet", "Mar 11"],
      ["No bed on Mar 17", null],
      ["Coach home", "Mar 18, 9 AM, not booked yet"],
    ]);
  });

  it("leaves out what somebody has said is fine", () => {
    const isFine = (kind: string) => kind !== "no-stay";
    const unbooked = coach({ status: "planned", confirmation: null });
    expect(said([unbooked], { isFine })).toEqual([
      ["No bed yet", "Fri to Mon"],
    ]);
  });
});
