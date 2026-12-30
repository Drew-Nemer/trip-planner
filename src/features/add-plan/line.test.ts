import { describe, expect, it } from "vitest";
import { readLine } from "./line";

// A trip from Friday, Jan 1 to Sunday, Jan 10.
const days = Array.from(
  { length: 10 },
  (_, index) => `2027-01-${String(index + 1).padStart(2, "0")}`,
);
const around = { days, near: days[0], today: null };
const read = (text: string, more = {}) =>
  readLine(text, { ...around, ...more });

describe("the day in a line", () => {
  it.each([
    ["Fri dinner 7pm", "Dinner", "2027-01-01", "19:00"],
    ["Sun brunch 10am", "Brunch", "2027-01-03", "10:00"],
    ["Dinner Saturday at 7", "Dinner", "2027-01-02", "19:00"],
    ["dinner at 7 on Sat", "Dinner", "2027-01-02", "19:00"],
    ["Museum on Jan 5th 2pm", "Museum", "2027-01-05", "14:00"],
    ["Museum 5 January", "Museum", "2027-01-05", null],
    ["Museum 1/5", "Museum", "2027-01-05", null],
    ["Tuesday Jan 5 spa 4pm", "Spa", "2027-01-05", "16:00"],
    ["Spa on the 6th", "Spa", "2027-01-06", null],
    ["Drinks Fri night at 9", "Drinks", "2027-01-01", "21:00"],
    [
      "Spa Sat 5pm, table by the window",
      "Spa, table by the window",
      "2027-01-02",
      "17:00",
    ],
    ["Hike Sat morning at 6", "Hike", "2027-01-02", "06:00"],
    ["Ski Mon 9am-3pm", "Ski", "2027-01-04", "09:00"],
    ["Harbor Inn from Saturday", "Harbor Inn", "2027-01-02", null],
    ["Harbor Inn starting on Sunday", "Harbor Inn", "2027-01-03", null],
  ])("reads %s", (text, title, day, start_time) => {
    expect(read(text)).toMatchObject({ title, day, start_time });
  });

  it("takes the first such day from the one in view", () => {
    expect(read("Fri dinner", { near: "2027-01-04" })?.day).toBe("2027-01-08");
    expect(read("Mon dinner", { near: "2027-01-06" })?.day).toBe("2027-01-04");
  });

  it("knows today and tomorrow while the trip is on", () => {
    const on = { today: "2027-01-02" };
    expect(read("tomorrow brunch 10am", on)).toMatchObject({
      title: "Brunch",
      day: "2027-01-03",
    });
    expect(read("Drinks tonight 9:30", on)).toMatchObject({
      title: "Drinks",
      day: "2027-01-02",
      start_time: "21:30",
    });
    expect(read("Call mom tomorrow")).toMatchObject({
      title: "Call mom tomorrow",
      day: null,
    });
  });

  it("leaves names alone", () => {
    for (const name of [
      "Sit in the sun",
      "Sun hat shopping",
      "Mon Ami Gabi",
      "Black Friday sale",
      "Sunset walk",
      "Wedding rehearsal",
      "Satellite museum",
    ]) {
      expect(read(name)).toMatchObject({ title: name, day: null });
    }
  });

  it("says when the trip has no such day", () => {
    expect(
      readLine("Wed dinner 7pm", { ...around, days: days.slice(0, 3) }),
    ).toMatchObject({ day: null, outside: "Wednesday", title: "Wed dinner" });
  });

  it.each([
    ["Jul 4 fireworks 9pm", "Jul 4"],
    ["dentist Jan 15th 9am", "Jan 15"],
    ["Fireworks 4 July", "Jul 4"],
  ])("says when %s is on no day of the trip", (text, outside) => {
    expect(read(text)).toMatchObject({ day: null, outside });
  });

  it("does not take every number for a date", () => {
    expect(read("Jul 4 party Sat 9pm")).toMatchObject({
      day: "2027-01-02",
      outside: null,
    });
    for (const name of ["Drinks at Marina 5", "Split 7/8 of a pizza"]) {
      expect(read(name)).toMatchObject({ title: name, outside: null });
    }
  });
});

describe("when, without a clock", () => {
  it("reads a part of the day", () => {
    expect(read("Museum Sat afternoon")).toMatchObject({
      title: "Museum",
      day: "2027-01-02",
      part: "afternoon",
      start_time: null,
    });
    expect(read("Lunch at the deli")).toMatchObject({
      title: "Lunch at the deli",
      part: "lunch",
    });
    expect(read("Museum")).toMatchObject({ part: null, meal: null });
  });

  it("reads a place beside a meal", () => {
    expect(read("skating after lunch Sat")).toMatchObject({
      title: "Skating",
      day: "2027-01-02",
      meal: { side: "after" },
    });
  });

  it("knows which 6 it is", () => {
    expect(read("Hike at 6 in the morning")?.start_time).toBe("06:00");
    expect(read("Hike at 6")?.start_time).toBe("18:00");
  });
});

describe("times typed in a hurry", () => {
  it.each([
    ["Dinner 7 to 9", "Dinner", "19:00", "21:00"],
    ["Dinner 7-9", "Dinner", "19:00", "21:00"],
    ["Museum from 10 to 12", "Museum", "10:00", "12:00"],
    ["Dinner @ 630pm", "Dinner", "18:30", null],
    ["Nightcap 11pm-1am", "Nightcap", "23:00", "01:00"],
    ["Party 9pm to midnight", "Party", "21:00", "00:00"],
    ["Picnic noon to 2", "Picnic", "12:00", "14:00"],
  ])("reads %s", (text, title, start_time, end_time) => {
    expect(read(text)).toMatchObject({
      title,
      start_time,
      end_time,
    });
  });

  it("does not take every pair of numbers for hours", () => {
    for (const name of ["Gate 7-9", "Drive Route 9-3", "Trail 3 to 5"]) {
      expect(read(name)).toMatchObject({ title: name, start_time: null });
    }
  });

  it("still needs a name", () => {
    expect(read("Fri")).toMatchObject({ title: "Fri" });
    expect(read("  ")).toBeNull();
  });
});

describe("an hour with nothing but a meal beside it", () => {
  it.each([
    ["Dinner with Lee at Canlis Tue 7", "Dinner with Lee at Canlis", "19:00"],
    ["dinner 7", "Dinner", "19:00"],
    ["brunch 11 with Sam", "Brunch with Sam", "11:00"],
    ["Lunch at the deli 1", "Lunch at the deli", "13:00"],
    ["breakfast 8", "Breakfast", "08:00"],
    ["meet Lee at 7", "Meet Lee", "19:00"],
    ["Meet the guide at 8", "Meet the guide", "08:00"],
    ["meet Lee at 10", "Meet Lee", "10:00"],
    ["ski lesson saturday 10", "Ski lesson", "10:00"],
    ["ski lesson 10", "Ski lesson", "10:00"],
    ["shuttle to the airport 2", "Shuttle to the airport", "14:00"],
    ["Museum Sat 2", "Museum", "14:00"],
    ["Hike Sat morning 6", "Hike", "06:00"],
    ["train sat 9", "Train", "09:00"],
  ])("reads %s", (text, title, start_time) => {
    expect(read(text)).toMatchObject({ title, start_time });
  });

  it.each([
    "Dinner for 7",
    "Dinner party of 8",
    "Dinner at Pier 7",
    "Lunch table 2",
    "Dinner 7 courses",
    "Lunch 40",
    "Museum 7",
    "Shuttle from gate 2",
    "Flight 7",
    "Tour for 4",
    "Train tickets 2",
    "Spa day 2",
  ])("leaves %s alone", (name) => {
    expect(read(name)).toMatchObject({ title: name, start_time: null });
  });
});

describe("check-in and check-out in one line", () => {
  it.each([
    ["Hotel Topnotch Fri to Sun", "Hotel Topnotch", "2027-01-01", 2],
    ["Hotel Topnotch Fri-Sun", "Hotel Topnotch", "2027-01-01", 2],
    [
      "Stay at Topnotch Resort Tue to Thu",
      "Stay at Topnotch Resort",
      "2027-01-05",
      2,
    ],
    ["Hotel Topnotch Jan 5 to 7", "Hotel Topnotch", "2027-01-05", 2],
    ["Hotel Topnotch Jan 5-7", "Hotel Topnotch", "2027-01-05", 2],
    ["Hotel Topnotch Jan 5 - Jan 8", "Hotel Topnotch", "2027-01-05", 3],
    ["Hotel Topnotch 1/5-1/8", "Hotel Topnotch", "2027-01-05", 3],
    ["Hotel from Saturday until Monday", "Hotel", "2027-01-02", 2],
    ["Fri to Sun Hotel Topnotch", "Hotel Topnotch", "2027-01-01", 2],
    // It ends on the day after the trip, a Monday.
    ["Hotel Topnotch Jan 9 to Mon", "Hotel Topnotch", "2027-01-09", 2],
  ])("reads %s", (text, title, day, nights) => {
    expect(read(text)).toMatchObject({
      title,
      day,
      nights: { nights, title },
      category: "lodging",
    });
  });

  it("keeps the hour they check in", () => {
    expect(read("Hotel Topnotch Fri to Sun 3pm")).toMatchObject({
      day: "2027-01-01",
      start_time: "15:00",
      nights: { nights: 2 },
    });
  });

  it("is only for a stay, or what was said to be one", () => {
    expect(read("Skiing Fri to Sun")?.nights).toBeNull();
    expect(readLine("The Marlowe Fri to Sun", around, true)).toMatchObject({
      title: "The Marlowe",
      day: "2027-01-01",
      nights: { nights: 2 },
    });
  });
});

describe("how long, and until when", () => {
  it.each([
    ["hike 3 hours Wed 8am", "Hike", "08:00", "11:00"],
    ["Hike 8am for 3 hours", "Hike", "08:00", "11:00"],
    ["2 hour massage 4pm", "Massage", "16:00", "18:00"],
    ["Run 7am 45 min", "Run", "07:00", "07:45"],
    ["Museum 1.5 hrs at 2", "Museum", "14:00", "15:30"],
    ["Tour 1 hr 30 min 10am", "Tour", "10:00", "11:30"],
    ["Coffee 10am for an hour", "Coffee", "10:00", "11:00"],
    ["Party 10pm 4 hours", "Party", "22:00", "02:00"],
    ["Train to Boston 9:15am arrives 1", "Train to Boston", "09:15", "13:00"],
    ["Train 2pm arrives 6", "Train", "14:00", "18:00"],
    ["Flight 11pm lands at 6:30am", "Flight", "23:00", "06:30"],
    ["Ski 9am-3pm", "Ski", "09:00", "15:00"],
  ])("reads %s", (text, title, start_time, end_time) => {
    expect(read(text)).toMatchObject({ title, start_time, end_time });
  });

  it("keeps the words where there is no hour to count from", () => {
    expect(read("Hike 3 hours")).toMatchObject({
      title: "Hike 3 hours",
      end_time: null,
      long: { minutes: 180, title: "Hike" },
    });
  });

  it.each([
    ["Leave in 2 hours 9am", "Leave in 2 hours"],
    ["Airport 2 hours before 9am", "Airport 2 hours before"],
    ["48 Hours exhibit 2pm", "48 Hours exhibit"],
    ["Happy hour 5pm", "Happy hour"],
  ])("leaves %s alone", (text, title) => {
    expect(read(text)).toMatchObject({ title, end_time: null });
  });
});
