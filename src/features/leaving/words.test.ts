import { describe, expect, it } from "vitest";
import type { Leaving } from "./leavings";
import { lightOutside } from "./light";
import {
  bareOutBy,
  countdown,
  forName,
  onTheDay,
  onTheTicket,
  rideAndTime,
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
      line: "Leave by 8:05 AM, train 8:42 AM",
    });
  });

  it("keeps to the departure once it is time to be out", () => {
    const line = (minutes: number) => onTheDay(lodge, "train", minutes).line;
    expect(line(8 * 60)).toBe("Leave by 8:05 AM, train 8:42 AM");
    expect(line(8 * 60 + 5)).toBe("Train 8:42 AM");
    const noRide = { ...lodge, ride: null, by: "11:00" };
    expect(onTheDay(noRide, null, 12 * 60).line).toBe("Check out by 11 AM");
  });

  it("says which day it is the evening before", () => {
    expect(theDayBefore(lodge, "train", "2027-01-01")).toEqual({
      title: "Tomorrow, 8:05 AM",
      line: "Train 8:42 AM, leaving Pine Lodge",
    });
    expect(theDayBefore(lodge, "train", "2026-12-30").title).toBe(
      "Saturday, 8:05 AM",
    );
    // Only the departure is known, and the line under it says that.
    const flight = { ...lodge, by: "08:42" };
    expect(theDayBefore(flight, "flight", "2027-01-01").title).toBe("Tomorrow");
  });

  it("goes by the check-out time when nothing leaves before it", () => {
    const later = { ...lodge, ride: null, by: "11:00" };
    expect(onTheDay(later, null).line).toBe("Check out by 11 AM");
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

it("keeps a time on one line beside the bags", () => {
  const train = {
    title: "Train home",
    start_time: "16:55:00",
    end_time: null,
    category: "travel" as const,
  };
  expect(rideAndTime(train, "train")).toBe("train\u00a04:55\u00a0PM");
  expect(
    rideAndTime({ ...train, category: "food" }, "Breakfast at the diner"),
  ).toBe("Breakfast at the diner 4:55\u00a0PM");
  expect(bareOutBy(lodge)).toBe("Leave\u00a0by\u00a08:05\u00a0AM");
  const later = { ...lodge, by: "11:00" };
  expect(bareOutBy(later)).toBe("Out\u00a0by\u00a011\u00a0AM");
  // When the train leaves is not when to be out of the door.
  expect(bareOutBy({ ...lodge, by: "08:42" })).toBeNull();
});

it("says of an arrival that it arrives, and never when to be out", () => {
  const coach: Leaving = {
    ...lodge,
    kind: "start",
    from: "home",
    checkOut: null,
    ride: {
      id: "coach",
      title: "Coach arrives in Dorset",
      startTime: null,
      arrives: "14:40",
      leaveBy: null,
    },
    by: null,
  };
  expect(onTheDay(coach, "coach", 480)).toEqual({
    title: "Leaving home",
    line: "Coach arrives 2:40 PM",
  });
  expect(theDayBefore(coach, "coach", "2027-01-01")).toEqual({
    title: "Tomorrow",
    line: "Coach arrives 2:40 PM",
  });
  expect(countdown(coach, 480)).toBeNull();
  const plan = {
    title: "Coach to Dorset",
    category: "travel" as const,
    start_time: null,
    end_time: "14:40:00",
    travel_mode: null,
  };
  expect(rideWord(plan)).toBe("coach");
  expect(rideAndTime(plan, "coach")).toBe(
    "coach\u00a0arrives\u00a02:40\u00a0PM",
  );
  expect(rideAndTime(plan, "drive")).toBe("arrive\u00a02:40\u00a0PM");
});

it("counts down in one number", () => {
  expect(timeLeft(42)).toBe("42 min");
  expect(timeLeft(60)).toBe("1 h");
  expect(timeLeft(130)).toBe("2 h 10");
});

it("counts to being out, then to the departure", () => {
  const at = (hour: number, minute: number, leaving = lodge) =>
    countdown(leaving, hour * 60 + minute)?.text ?? null;
  expect(at(6, 55)).toBe("1 h 10");
  expect(countdown(lodge, 7 * 60 + 56)?.soon).toBe(true);
  // Past eight, and the train leaves at 8:42.
  expect(at(8, 6)).toBe("36 min");
  expect(at(8, 42)).toBe("Time to go");
  expect(at(9, 42)).toBeNull();
  // Out by eleven, for a train hours later.
  const ride = { ...lodge, by: "11:00", checkOut: "11:00" };
  const late = { id: "t", title: "", startTime: "16:55", leaveBy: null };
  expect(at(11, 30, { ...ride, ride: late })).toBe("Time to go");
  expect(at(15, 0, { ...ride, ride: late })).toBe("Time to go");
  expect(at(16, 25, { ...ride, ride: late })).toBe("30 min");
  expect(at(12, 0, { ...ride, ride: null })).toBeNull();
  // Nothing known but when the train leaves.
  const train = (hour: number) =>
    countdown({ ...ride, ride: late, by: "16:55" }, hour * 60, true);
  expect(train(15)).toEqual({ text: "1 h 55", isLeft: true, soon: false });
  expect(train(16)?.soon).toBe(true);
  expect(train(17)).toBeNull();
});

it("shows the light there is outside", () => {
  const sun = { rise: 440, set: 990 };
  expect(lightOutside(sun, 5 * 60)).toBe("night");
  expect(lightOutside(sun, 7 * 60)).toBe("twilight");
  expect(lightOutside(sun, 12 * 60)).toBe("day");
  expect(lightOutside(sun, 21 * 60)).toBe("night");
});

describe("who a gift is for", () => {
  it("is said in a sentence, with names as they are", () => {
    expect(["Mom", "Us", "A friend", "Ursula", "Melanie"].map(forName)).toEqual(
      ["for Mom", "for us", "for a friend", "for Ursula", "for Melanie"],
    );
  });
});
