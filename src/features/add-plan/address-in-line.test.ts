import { describe, expect, it } from "vitest";
import { readAddress } from "./address-in-line";
import { readLine } from "./line";

const around = {
  days: ["2027-01-01", "2027-01-02", "2027-01-03"],
  near: "2027-01-02",
  today: null,
};

describe("an address in a line", () => {
  it.each([
    [
      "Dinner at Doc Ponds, 294 Mountain Rd, Stowe 7pm",
      "Dinner at Doc Ponds",
      "294 Mountain Rd, Stowe",
      "19:00",
    ],
    ["Dinner at 294 Mountain Rd at 7pm", "Dinner", "294 Mountain Rd", "19:00"],
    [
      "Doc Ponds 294 Mountain Rd Stowe VT 05672",
      "Doc Ponds",
      "294 Mountain Rd Stowe VT 05672",
      null,
    ],
    [
      "Museum, 11 W 53rd St, New York, NY 10019, USA Sun 2pm",
      "Museum",
      "11 W 53rd St, New York, NY 10019, USA",
      "14:00",
    ],
    ["Coffee, 200 Route 100, Waterbury", "Coffee", "200 Route 100, Waterbury"],
    [
      "Shopping (1 Church St, Burlington) after lunch",
      "Shopping",
      "1 Church St, Burlington",
    ],
    // It has no other name.
    [
      "Fri 294 Mountain Rd, Stowe",
      "294 Mountain Rd, Stowe",
      "294 Mountain Rd, Stowe",
    ],
  ])("reads it out of %s", (line, title, address, start = null) => {
    expect(readLine(line, around)).toMatchObject({
      title,
      address,
      start_time: start,
    });
  });

  it("leaves the day after it alone", () => {
    expect(readLine("Dinner at 7 Mountain Rd Fri 8pm", around)).toMatchObject({
      title: "Dinner",
      day: "2027-01-01",
      address: "7 Mountain Rd",
    });
  });

  it.each([
    "2 hour Drive",
    "5 course dinner at the Square",
    "Dinner at 7 Union Square Cafe",
    "Flight 214 to Burlington",
    "294 Mountain Rd, Stowe",
    "12 Grove St, New York to 5 Main St",
  ])("finds none to lift out of %s", (line) => {
    expect(readAddress(line)).toBeNull();
  });
});
