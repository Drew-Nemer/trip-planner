import { describe, expect, it } from "vitest";
import type { Leaving } from "./leavings";
import { lightOutside } from "./light";
import {
  clock,
  onTheDay,
  onTheTicket,
  rideWord,
  theDayBefore,
  timeLeft,
} from "./words";

const lodge: Leaving = {
  day: "2027-01-02",
  kind: "home",
  from: "Pine Lodge",
  to: "home",
  checkOut: "11:00",
  ride: {
    id: "train",
    title: "Train home",
    startTime: "08:42",
    leaveBy: "08:05",
  },
  by: "08:05",
};

describe("the strip", () => {
  it("says where from and until when on the day", () => {
    expect(onTheDay(lodge, "train")).toEqual({
      title: "Pine Lodge",
      line: "Leave by 8:05, train 8:42",
    });
  });

  it("says which day it is the evening before", () => {
    expect(theDayBefore(lodge, "train", "2027-01-01")).toEqual({
      title: "Tomorrow, 8:05",
      line: "Leaving Pine Lodge, train 8:42",
    });
    expect(theDayBefore(lodge, "train", "2026-12-30").title).toBe(
      "Saturday, 8:05",
    );
  });

  it("goes by the check-out time when nothing leaves before it", () => {
    const later = { ...lodge, ride: null, by: "11:00" };
    expect(onTheDay(later, null).line).toBe("Check out by 11:00");
  });

  it("still says something with no times and no name", () => {
    const bare: Leaving = {
      ...lodge,
      kind: "move",
      from: null,
      to: "Boston",
      checkOut: null,
      ride: null,
      by: null,
    };
    expect(onTheDay(bare, null)).toEqual({
      title: "Checking out",
      line: "Next, Boston",
    });
    expect(theDayBefore(bare, null, "2027-01-01")).toEqual({
      title: "Tomorrow",
      line: "Leaving",
    });
    expect(onTheDay({ ...bare, kind: "start" }, null)).toEqual({
      title: "Leaving home",
      line: "Saturday",
    });
  });
});

describe("a journey in words", () => {
  it("is called by how it is made", () => {
    const plan = { category: "travel" as const, travel_mode: null };
    expect(rideWord({ ...plan, title: "Train to Vermont" })).toBe("train");
    expect(
      rideWord({ ...plan, title: "To the lodge", travel_mode: "drive" }),
    ).toBe("drive");
    expect(rideWord({ ...plan, title: "To the lodge" })).toBe("To the lodge");
  });

  it("shows the seats, or else the code", () => {
    const seats = (notes: string | null) =>
      onTheTicket({ notes, confirmation: "TRN519" });
    expect(seats("Coach 5, seats 12A and 12B")).toBe("Seats 12A and 12B");
    expect(seats("Seat 4C, by the window")).toBe("Seat 4C");
    expect(seats("Quiet car")).toBe("Code TRN519");
    expect(onTheTicket({ notes: null, confirmation: null })).toBeNull();
  });
});

it("counts down in one number", () => {
  expect(timeLeft(42)).toBe("42 min");
  expect(timeLeft(60)).toBe("1 h");
  expect(timeLeft(130)).toBe("2 h 10");
  expect(clock("13:05:00")).toBe("1:05");
  expect(clock("00:30")).toBe("12:30");
});

it("shows the light there is outside", () => {
  const sun = { rise: 440, set: 990 };
  expect(lightOutside(sun, 5 * 60)).toBe("night");
  expect(lightOutside(sun, 7 * 60)).toBe("twilight");
  expect(lightOutside(sun, 12 * 60)).toBe("day");
  expect(lightOutside(sun, 21 * 60)).toBe("night");
});
