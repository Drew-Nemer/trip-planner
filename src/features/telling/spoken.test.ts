import { describe, expect, it } from "vitest";
import { asLine, plainTimes } from "./spoken";

describe("asLine", () => {
  it("makes one plan said out loud read like a typed one", () => {
    expect(asLine("We're having dinner at 7 on Friday")).toBe(
      "dinner at 7 on Friday",
    );
    expect(asLine("Okay, so we're going to go skating Saturday")).toBe(
      "skating Saturday",
    );
    expect(asLine("dinner at seven thirty on Friday")).toBe(
      "dinner at 7:30 on Friday",
    );
    expect(
      asLine("okay so the dinner on Sunday is at seven thirty at Joe Beef"),
    ).toBe("dinner on Sunday at 7:30 at Joe Beef");
    expect(asLine("The dinner is at Joe Beef at 7")).toBe(
      "dinner at Joe Beef at 7",
    );
  });

  it("leaves what is typed as it is", () => {
    for (const line of [
      "Fri dinner 7pm",
      "Ok Cafe 9am",
      "Let's Eat Cafe 8am",
      "Go Skate Boston",
      "Dinner at Eleven Madison Park",
      "Walk around 3 lakes",
      "The Well",
      "So Ho House 9pm",
      "The spa at 3",
    ]) {
      expect(asLine(line)).toBe(line);
    }
  });
});

describe("plainTimes", () => {
  it("writes hours the way they are typed", () => {
    expect(plainTimes("dinner around seven thirty")).toBe("dinner at 7:30");
    expect(plainTimes("we land at ten forty")).toBe("we land at 10:40");
    expect(plainTimes("land at eleven twenty-five")).toBe("land at 11:25");
    expect(plainTimes("dinner at seven forty five")).toBe("dinner at 7:45");
    expect(plainTimes("there by six fifty")).toBe("there by 6:50");
    expect(plainTimes("back at six twenty minutes later")).toBe(
      "back at 6 twenty minutes later",
    );
    expect(plainTimes("make it eleven twenty")).toBe("make it 11:20");
    expect(plainTimes("spa at quarter past 3 p.m. today")).toBe(
      "spa at 3:15 pm today",
    );
    expect(plainTimes("a hike for three hours")).toBe("a hike for 3 hours");
  });
});
