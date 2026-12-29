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
    ["Hike Sat morning at 6", "Hike", "2027-01-02", "06:00"],
    ["Ski Mon 9am-3pm", "Ski", "2027-01-04", "09:00"],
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
