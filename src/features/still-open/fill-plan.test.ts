import { describe, expect, it } from "vitest";
import type { ReadPlan } from "@/features/confirmations/read";
import { settle } from "@/features/itinerary/change-plan";
import {
  dinner,
  FRI,
  plan,
  SAT,
  SUN,
  TRIP,
} from "@/features/itinerary/test-plans";
import { fillPlan, saysOf } from "./fill-plan";

const nothing: ReadPlan = {
  title: "Reservation",
  category: "food",
  day: null,
  start_time: null,
  end_time: null,
  end_day: null,
  location: null,
  confirmation: null,
  phone: null,
  url: null,
  entry: null,
  entry_ready: false,
  notes: null,
  cancel_day: null,
  cancel_time: null,
};
const table: ReadPlan = {
  ...nothing,
  title: "Dinner at The Example Grill",
  day: SAT,
  start_time: "19:30",
  location: "12 Example Street",
  confirmation: "TBL42",
  entry: "Table for 2",
  entry_ready: true,
};

describe("fillPlan", () => {
  it("books the plan and takes the booking's time, which was a guess", () => {
    const { change, otherDay } = fillPlan(
      dinner({ title: "Dinner at the grill", location: null }),
      table,
      TRIP,
    );
    expect(change).toMatchObject({
      status: "booked",
      start_time: "19:30",
      confirmation: "TBL42",
      location: "12 Example Street",
      entry: "Table for 2",
      entry_ready: true,
    });
    expect(otherDay).toBeNull();
  });

  it("names a dinner that said no place, and keeps a name that does", () => {
    const named = (title: string) =>
      fillPlan(dinner({ title }), table, TRIP).change.title;
    expect(named("Dinner at a cute pub")).toBe("Dinner at The Example Grill");
    expect(named("Birthday at Example")).toBeUndefined();
  });

  it("never replaces what someone typed", () => {
    const { change } = fillPlan(
      dinner({ location: "Upstairs", notes: "By the window", phone: "1" }),
      { ...table, notes: "Party of 2", phone: "2" },
      TRIP,
    );
    expect(change.location).toBeUndefined();
    expect(change.notes).toBeUndefined();
    expect(change.phone).toBeUndefined();
  });

  it("moves a plan that wasn't booked to the day of its booking", () => {
    expect(fillPlan(dinner(), { ...table, day: SUN }, TRIP).change.day).toBe(
      SUN,
    );
  });

  it("tells another day of a booked plan, and one outside the trip", () => {
    const booked = dinner({ status: "booked", confirmation: "TBL42" });
    const other = fillPlan(booked, { ...table, day: SUN }, TRIP);
    expect(other.otherDay).toBe(SUN);
    expect(other.change.day).toBeUndefined();
    expect(other.change.start_time).toBeUndefined();
    const away = fillPlan(dinner(), { ...table, day: "2027-06-01" }, TRIP);
    expect(away.otherDay).toBe("2027-06-01");
    expect(away.change.day).toBeUndefined();
  });

  it("tells the other nights of a booked stay from first to last", () => {
    const lodge = plan({
      title: "Example Lodge",
      category: "lodging",
      status: "booked",
      day: FRI,
      end_day: SAT,
    });
    const read: ReadPlan = {
      ...nothing,
      title: "Example Lodge",
      category: "lodging",
      day: FRI,
      end_day: SUN,
      confirmation: "LDG7",
    };
    const fill = fillPlan(lodge, read, TRIP);
    expect(fill.change).toEqual({ confirmation: "LDG7" });
    expect(saysOf(fill)).toBe(
      "Filled in the booking number. The booking says Mar 5 – 7, so check the days.",
    );
  });

  it("gives a coach both of its times", () => {
    const coach = plan({
      title: "Coach to the valley",
      category: "travel",
      start_time: "14:40:00",
      location: null,
    });
    const read: ReadPlan = {
      ...nothing,
      title: "Bus to Pine Valley",
      category: "travel",
      day: SAT,
      start_time: "10:15",
      end_time: "14:40",
    };
    const { change, added } = fillPlan(coach, read, TRIP);
    expect(change).toEqual({
      status: "booked",
      start_time: "10:15",
      end_time: "14:40",
    });
    expect(added).toEqual(["the time"]);
    const settled = settle(coach, change, TRIP);
    expect(settled).toMatchObject({ ok: true, set: change });
  });

  it("says the time once more only when it is another one", () => {
    const { change } = fillPlan(
      dinner({ start_time: "19:30:00", end_time: null }),
      table,
      TRIP,
    );
    expect(change.start_time).toBeUndefined();
  });

  it("says where the plan went when its day or hour was another", () => {
    const says = (fields: Parameters<typeof dinner>[0], read = table) =>
      saysOf(fillPlan(dinner(fields), read, TRIP));
    const at = { title: "Dinner at the grill", start_time: "18:00" };
    expect(says(at)).toMatch(/ It’s 7:30 PM now\.$/);
    expect(says(at, { ...table, day: SUN })).toMatch(
      / It’s Sun, Mar 7, 7:30 PM now\.$/,
    );
    expect(says({ ...at, start_time: "19:30" })).not.toMatch(/now/);
    expect(says({ ...at, start_time: null })).not.toMatch(/now/);
  });

  it("takes all about the place from a table at another restaurant", () => {
    const pier = { ...table, title: "Dinner at The Pier", phone: "555 0100" };
    const hoped = (title: string) =>
      fillPlan(
        dinner({ title, location: "1 Harbor Way", phone: "1", url: "x" }),
        pier,
        TRIP,
      ).change;
    expect(hoped("Dinner at Harbor Grill")).toMatchObject({
      title: "Dinner at The Pier",
      location: "12 Example Street",
      phone: "555 0100",
      url: null,
    });
    expect(hoped("Anniversary dinner at Harbor Grill").title).toBe(
      "Anniversary dinner at The Pier",
    );
    expect(hoped("Harbor Grill").title).toBe("Dinner at The Pier");
    const booked = dinner({
      title: "Dinner at Harbor Grill",
      status: "booked",
      location: "1 Harbor Way",
    });
    expect(fillPlan(booked, pier, TRIP).change.title).toBeUndefined();
  });
});
