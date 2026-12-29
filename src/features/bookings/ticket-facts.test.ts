import { describe, expect, it } from "vitest";
import { plan } from "./plan.fixture";
import {
  bookingDays,
  bookingName,
  numberGroups,
  ticketDetails,
  ticketTimes,
} from "./ticket-facts";

describe("ticketTimes", () => {
  it("says when a journey leaves and arrives", () => {
    expect(
      ticketTimes(
        plan({ category: "travel", start_time: "09:05", end_time: "13:20" }),
      ),
    ).toEqual([
      { at: "9:05 AM", label: "Departs" },
      { at: "1:20 PM", label: "Arrives" },
    ]);
  });

  it("names the day a night train arrives", () => {
    expect(
      ticketTimes(
        plan({
          category: "travel",
          start_time: "22:00",
          end_time: "07:00",
          end_day: "2027-01-02",
        }),
      )[1],
    ).toEqual({ at: "7 AM", label: "Arrives, Sat" });
  });

  it("gives a stay its check-in and check-out, by day where no hour is known", () => {
    expect(
      ticketTimes(
        plan({
          category: "lodging",
          start_time: "15:00",
          end_day: "2027-01-03",
        }),
      ),
    ).toEqual([
      { at: "3 PM", label: "Check-in, Fri" },
      { at: "Sun, Jan 3", label: "Check-out" },
    ]);
  });

  it("leads with the start of anything else, and with nothing at no time", () => {
    expect(
      ticketTimes(plan({ start_time: "19:30", end_time: "21:00" })),
    ).toEqual([{ at: "7:30 PM" }]);
    expect(ticketTimes(plan({ start_time: null }))).toEqual([]);
  });
});

describe("ticketDetails", () => {
  it("finds the table, the coach and the seats in a note", () => {
    expect(ticketDetails("table for 2, by the window")).toEqual([
      "Table for 2",
    ]);
    expect(ticketDetails("Coach 5, seats 12A and 12B")).toEqual([
      "Coach 5",
      "Seats 12A and 12B",
    ]);
    expect(ticketDetails("Amtrak train 290 · Rutland, VT to New York")).toEqual(
      ["Amtrak train 290"],
    );
  });

  it("leaves an ordinary note alone", () => {
    expect(ticketDetails("Ask for the corner table. Bring a towel.")).toEqual(
      [],
    );
    expect(ticketDetails("Pick the car up at 9:30. Lunch on the way.")).toEqual(
      [],
    );
    expect(ticketDetails("The bus leaves early")).toEqual([]);
    expect(ticketDetails(null)).toEqual([]);
  });
});

describe("numberGroups", () => {
  it("cuts a number into groups that can be read aloud", () => {
    expect(numberGroups("K3XQ9Z")).toEqual(["K3X", "Q9Z"]);
    expect(numberGroups("HTL20931")).toEqual(["HTL", "20931"]);
    expect(numberGroups("4417203")).toEqual(["441", "7203"]);
    expect(numberGroups("44172038")).toEqual(["4417", "2038"]);
    expect(numberGroups("4417203899")).toEqual(["441", "720", "3899"]);
  });

  it("leaves a short one whole, and keeps the groups of whoever wrote it", () => {
    expect(numberGroups("7F2Q")).toEqual(["7F2Q"]);
    expect(numberGroups(" 88 1234 567 ")).toEqual(["88", "1234", "567"]);
    expect(numberGroups("GMI-20411")).toEqual(["GMI-20411"]);
  });

  it("loses no letter, at any length", () => {
    for (let length = 1; length <= 30; length += 1) {
      const code = "7KQ2M9XWP4".repeat(3).slice(0, length);
      expect(numberGroups(code).join("")).toBe(code);
      expect(Math.max(...numberGroups(code).map((g) => g.length))).toBeLessThan(
        6,
      );
    }
  });
});

describe("the rest of a ticket", () => {
  it("calls a stay by its own name", () => {
    expect(
      bookingName({ title: "Check in at the Fern Inn", category: "lodging" }),
    ).toBe("Fern Inn");
    expect(bookingName({ title: "Dinner at Alma", category: "food" })).toBe(
      "Dinner at Alma",
    );
  });

  it("says the days it lasts", () => {
    expect(bookingDays(plan({}))).toBe("Fri, Jan 1");
    expect(bookingDays(plan({ end_day: "2027-01-03" }))).toBe(
      "Fri, Jan 1 to Sun, Jan 3",
    );
  });
});
