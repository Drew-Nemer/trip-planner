import { describe, expect, it } from "vitest";
import type { ReadPlan } from "@/features/confirmations/read";
import {
  filledWords,
  fillStay,
  isAboutStay,
  isUnnamed,
  type Stay,
} from "./fill";

const stay: Stay = {
  title: "Inn by the river",
  status: "planned",
  day: "2027-06-15",
  end_day: "2027-06-17",
  start_time: null,
  end_time: null,
  location: null,
  confirmation: null,
  phone: null,
  url: null,
  notes: null,
  cancel_day: null,
  cancel_time: null,
};
const trip = { start_date: "2027-06-12", end_date: "2027-06-19" };
const read: ReadPlan = {
  title: "The River Inn & Suites",
  category: "lodging",
  day: "2027-06-15",
  end_day: "2027-06-17",
  start_time: "15:00",
  end_time: "11:00",
  location: "12 Commercial St, Leavenworth, WA",
  confirmation: "RVR20931",
  phone: "+1 509 555 0100",
  url: "https://example.com/river-inn",
  entry: null,
  entry_ready: false,
  notes: "Room 12",
  cancel_day: "2027-06-13",
  cancel_time: "18:00",
};

describe("fillStay", () => {
  it("fills in what is empty and books it", () => {
    const { change, nights } = fillStay(stay, read, trip);
    expect(change).toEqual({
      status: "booked",
      start_time: "15:00",
      end_time: "11:00",
      location: "12 Commercial St, Leavenworth, WA",
      confirmation: "RVR20931",
      phone: "+1 509 555 0100",
      url: "https://example.com/river-inn",
      notes: "Room 12",
      cancel_day: "2027-06-13",
      cancel_time: "18:00",
    });
    expect(nights).toBeNull();
  });

  it("never replaces what someone typed", () => {
    const typed: Stay = {
      ...stay,
      status: "booked",
      start_time: "20:30:00",
      end_time: "10:00:00",
      location: "The blue house by the bridge",
      confirmation: "OLD1",
      phone: "555 0101",
      url: "https://example.com/mine",
      notes: "Key in the box",
      cancel_day: "2027-06-10",
      cancel_time: null,
    };
    const fill = fillStay(typed, read, trip);
    expect(fill.change).toEqual({});
    expect(filledWords(fill)).toBe("Nothing new in it");
  });

  it("wipes nothing because the confirmation leaves it out", () => {
    const bare: ReadPlan = {
      ...read,
      start_time: null,
      end_time: null,
      location: null,
      phone: null,
      url: null,
      notes: null,
      cancel_day: null,
      cancel_time: null,
    };
    expect(fillStay(stay, bare, trip).change).toEqual({
      status: "booked",
      confirmation: "RVR20931",
    });
  });

  it("gives a name only to a stay without one", () => {
    expect(fillStay({ ...stay, title: "Hotel" }, read, trip).change.title).toBe(
      "The River Inn & Suites",
    );
    expect(
      fillStay(
        { ...stay, title: "Hotel" },
        { ...read, title: "Place to stay" },
        trip,
      ).change.title,
    ).toBeUndefined();
  });

  it("takes the days and times of the booking over a guess", () => {
    const guess: Stay = { ...stay, start_time: "17:00:00" };
    const other = { ...read, day: "2027-06-16", end_day: "2027-06-18" };
    const { change, nights } = fillStay(guess, other, trip);
    expect(change).toMatchObject({
      day: "2027-06-16",
      end_day: "2027-06-18",
      start_time: "15:00",
    });
    expect(nights).toBeNull();
  });

  it("tells of other nights once it is booked, and leaves them be", () => {
    const booked: Stay = { ...stay, status: "booked", start_time: "17:00:00" };
    const other = { ...read, end_day: "2027-06-18" };
    const { change, nights } = fillStay(booked, other, trip);
    expect(nights).toEqual({ day: "2027-06-15", end_day: "2027-06-18" });
    expect(change).not.toHaveProperty("day");
    expect(change).not.toHaveProperty("end_day");
    expect(change).not.toHaveProperty("start_time");
  });

  it("never moves a stay out of the trip", () => {
    const { change, nights } = fillStay(
      stay,
      { ...read, day: "2027-07-15", end_day: "2027-07-17" },
      trip,
    );
    expect(nights).toEqual({ day: "2027-07-15", end_day: "2027-07-17" });
    expect(change).not.toHaveProperty("day");
    expect(change.location).toBe(read.location);
  });

  it("has nothing to say about nights a confirmation leaves out", () => {
    const vague = fillStay(stay, { ...read, end_day: null }, trip);
    expect(vague.nights).toBeNull();
    expect(vague.change).not.toHaveProperty("day");
  });

  it("leaves a stay that was skipped or is over as it is", () => {
    expect(
      fillStay({ ...stay, status: "skipped" }, read, trip).change.status,
    ).toBeUndefined();
  });

  it("says what it filled in", () => {
    expect(filledWords(fillStay(stay, read, trip))).toBe(
      "Filled in check-in, check-out and 6 more",
    );
    const only = (part: Partial<ReadPlan>): ReadPlan => ({
      ...read,
      start_time: null,
      end_time: null,
      location: null,
      confirmation: null,
      phone: null,
      url: null,
      notes: null,
      cancel_day: null,
      cancel_time: null,
      ...part,
    });
    const words = (part: Partial<ReadPlan>) =>
      filledWords(fillStay(stay, only(part), trip));
    expect(words({ phone: "1", confirmation: "A1" })).toBe(
      "Filled in the booking number and the phone number",
    );
    expect(words({ phone: "1" })).toBe("Filled in the phone number");
    expect(words({})).toBe("Booked");
  });
});

describe("isUnnamed", () => {
  it("knows a kind of place from a place", () => {
    for (const title of [
      "Hotel",
      "our hotel",
      "The lodge",
      "Place to stay",
      "Airbnb",
      "Check in",
      "Check in at the hotel",
      "Check-in to our cabin",
    ]) {
      expect(isUnnamed(title), title).toBe(true);
    }
    for (const title of [
      "Inn by the river",
      "Hotel Lumen",
      "Lodge at the mountain",
      "House of Blues",
      "The Homestead",
    ]) {
      expect(isUnnamed(title), title).toBe(false);
    }
  });
});

describe("isAboutStay", () => {
  const is = (there: Partial<Stay>, found: Partial<ReadPlan> = {}) =>
    isAboutStay(
      { ...stay, category: "lodging", ...there },
      { ...read, ...found },
    );

  it("knows the stay it is for by a word of its name", () => {
    expect(is({ title: "Inn by the river" })).toBe(true);
    expect(is({ title: "Hotel Lumen" })).toBe(false);
    // "Inn" and "Suites" are in the names of a thousand places.
    expect(is({ title: "Pine Inn & Suites" })).toBe(false);
  });

  it("knows it by its address, or when it has no name yet", () => {
    expect(is({ title: "Hotel Lumen", location: "12 Commercial Street" })).toBe(
      true,
    );
    expect(is({ title: "Hotel" })).toBe(true);
    expect(is({ title: "Hotel Lumen" }, { title: "Place to stay" })).toBe(true);
  });

  it("goes by the nights, also when the guess was a day off", () => {
    expect(is({ day: "2027-06-16", end_day: "2027-06-18" })).toBe(true);
    // One checks out on the day the other checks in.
    expect(is({ day: "2027-06-17", end_day: "2027-06-19" })).toBe(false);
  });

  it("leaves a stay that has its number, was skipped, or is no stay", () => {
    expect(is({ confirmation: "OTHER1" })).toBe(false);
    expect(is({ status: "skipped" })).toBe(false);
    expect(is({}, { category: "food" })).toBe(false);
  });
});
