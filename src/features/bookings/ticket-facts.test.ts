import { describe, expect, it } from "vitest";
import { plan } from "./plan.fixture";
import {
  bookingName,
  journeyEnds,
  momentLine,
  numberGroups,
  placeLine,
  seatLine,
  stubLines,
  ticketDetails,
  ticketLine,
  whereTo,
} from "./ticket-facts";

const now = (today: string, hour: number) => ({ today, minutes: hour * 60 });
const train = plan({
  title: "Train up",
  category: "travel",
  start_time: "16:55:00",
  end_time: "20:08:00",
});
const inn = plan({
  title: "Check in at the Fern Inn",
  category: "lodging",
  start_time: "15:00:00",
  end_time: "11:00:00",
  end_day: "2027-01-03",
});

describe("ticketLine", () => {
  it("says when a journey runs, with a shared AM or PM once", () => {
    expect(ticketLine(train, null)).toBe("4:55 to 8:08 PM");
    expect(ticketLine({ ...train, start_time: "09:05" }, null)).toBe(
      "9:05 AM to 8:08 PM",
    );
    expect(ticketLine({ ...train, end_time: "07:00" }, null)).toBe(
      "4:55 PM to Sat, 7 AM",
    );
  });

  it("gives a stay from check-in to check-out, and then only until", () => {
    expect(ticketLine(inn, null)).toBe("3 PM to Sun, 11 AM");
    expect(ticketLine(inn, now("2027-01-01", 14))).toBe("3 PM to Sun, 11 AM");
    expect(ticketLine(inn, now("2027-01-01", 15))).toBe("Until Sun, 11 AM");
    expect(ticketLine(inn, now("2027-01-03", 9))).toBe("Until 11 AM");
    expect(ticketLine({ ...inn, start_time: null }, null)).toBe(
      "Until Sun, 11 AM",
    );
    expect(ticketLine({ ...inn, end_time: null }, null)).toBe("3 PM to Sun");
    expect(ticketLine({ ...inn, end_day: null }, null)).toBe("3 PM");
  });

  it("says for how many a table is", () => {
    const table = { start_time: "19:00", end_time: "21:00" };
    expect(ticketLine(plan(table), null)).toBe("7 PM");
    expect(ticketLine(plan({ ...table, notes: "Table for 2" }), null)).toBe(
      "7 PM for 2",
    );
    expect(ticketLine(plan({ notes: "3 adults" }), null)).toBe("For 3");
    expect(ticketLine(plan({}), null)).toBeNull();
  });

  it("says the part of the day where there is no hour", () => {
    const lunch = plan({ place_at: 12.5 * 60 });
    expect(ticketLine(lunch, null)).toBe("Lunch");
    expect(ticketLine({ ...lunch, notes: "Table for 4" }, null)).toBe(
      "Lunch, for 4",
    );
  });
});

describe("journeyEnds", () => {
  it("names where it runs from and to only when that is written down", () => {
    expect(
      journeyEnds({ ...train, notes: "Delta 5123 · JFK to BTV" })?.map(
        ({ label }) => label,
      ),
    ).toEqual(["JFK", "BTV"]);
    expect(
      journeyEnds({
        ...train,
        title: "Train from Dover to Calais",
        end_time: "06:00",
      }),
    ).toEqual([
      { at: "4:55 PM", label: "Dover" },
      { at: "6 AM", label: "Calais, Sat" },
    ]);
    expect(
      journeyEnds({ ...train, notes: "Sit on the left to see the river" })?.map(
        ({ label }) => label,
      ),
    ).toEqual(["Leaves", "Arrives"]);
  });

  it("is only for journeys with both times", () => {
    expect(journeyEnds({ ...train, end_time: null })).toBeNull();
    expect(journeyEnds(inn)).toBeNull();
  });
});

describe("momentLine", () => {
  it("says the day the way a person would", () => {
    const jazz = plan({ start_time: "22:15" });
    expect(momentLine(jazz, now("2027-01-01", 9))).toBe("Tonight, 10:15 PM");
    expect(momentLine(train, now("2027-01-01", 9))).toBe("Today, 4:55 PM");
    expect(momentLine(train, now("2026-12-31", 9))).toBe("Tomorrow, 4:55 PM");
    expect(momentLine(train, null)).toBe("Fri, Jan 1, 4:55 PM");
  });

  it("says for how many, and the part of the day without an hour", () => {
    const table = plan({ start_time: "19:30", notes: "Table for 2" });
    expect(momentLine(table, null)).toBe("Fri, Jan 1, 7:30 PM, for 2");
    const evening = plan({ place_at: 19 * 60 });
    expect(momentLine(evening, null)).toBe("Fri, Jan 1, evening");
    for (const notes of ["Booked for 2 nights", "Reservation for 7 PM"]) {
      expect(momentLine(plan({ notes }), null)).toBe("Fri, Jan 1");
    }
  });

  it("is about check-in, and about check-out once there", () => {
    expect(momentLine(inn, now("2027-01-01", 9))).toBe("Check in today, 3 PM");
    expect(momentLine(inn, now("2027-01-01", 18))).toBe(
      "Check out Sun, Jan 3, 11 AM",
    );
    expect(momentLine(inn, now("2027-01-02", 9))).toBe(
      "Check out tomorrow, 11 AM",
    );
  });
});

describe("placeLine", () => {
  it("says where, and when it ends", () => {
    const at = { location: "King Street Station" };
    expect(placeLine({ ...train, ...at }, null)).toBe(
      "King Street Station, arrives 8:08 PM",
    );
    expect(placeLine({ ...train, ...at, end_time: "07:00" }, null)).toBe(
      "King Street Station, arrives Sat, 7 AM",
    );
    expect(placeLine({ ...inn, location: "1200 Front St" }, null)).toBe(
      "1200 Front St, until Sun, 11 AM",
    );
  });

  it("leaves out what only the post needs", () => {
    const at = (location: string) => placeLine(plan({ location }), null);
    expect(at("25 Main Street, Lake Placid, NY 12946")).toBe(
      "25 Main Street, Lake Placid",
    );
    expect(at("25 Main St, Lake Placid, NY 12946, USA")).toBe(
      "25 Main St, Lake Placid",
    );
    expect(at("King Street Station, Burlington, VT")).toBe(
      "King Street Station, Burlington, VT",
    );
  });

  it("says one of them, or nothing", () => {
    expect(placeLine(train, null)).toBe("Arrives 8:08 PM");
    expect(placeLine(plan({ location: "The Low Note" }), null)).toBe(
      "The Low Note",
    );
    expect(placeLine(plan({}), null)).toBeNull();
  });

  it("leaves the check-out to the line above once they are there", () => {
    const there = now("2027-01-02", 9);
    expect(placeLine({ ...inn, location: "1200 Front St" }, there)).toBe(
      "1200 Front St",
    );
  });
});

describe("ticketDetails", () => {
  it("finds the table, the coach and the seats in a note", () => {
    expect(ticketDetails("table for 2, by the window")).toEqual([]);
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

describe("seatLine", () => {
  it("is the seats before the room, and the room before the coach", () => {
    expect(seatLine("Amtrak train 290. Coach 5, seats 12A and 12B")).toBe(
      "Seats 12A, 12B",
    );
    expect(seatLine("Seats 1A, 1B, and 1C")).toBe("Seats 1A, 1B, 1C");
    expect(seatLine("Room 512, late arrival is fine")).toBe("Room 512");
    expect(seatLine("Coach 5")).toBe("Coach 5");
  });

  it("is empty when the note says none of them", () => {
    expect(seatLine("Amtrak train 290")).toBeNull();
    expect(seatLine(null)).toBeNull();
  });
});

describe("whereTo", () => {
  const to = (title: string, category = train.category) =>
    whereTo({ title, category });

  it("is the place a journey goes to", () => {
    expect(to("Flight to Seattle")).toEqual(["Flight to ", "Seattle"]);
    expect(to("Train to the river")).toEqual(["Train to ", "The river"]);
  });

  it("leaves every other name whole", () => {
    expect(to("Flight home")).toBeNull();
    expect(to("Amtrak to Rutland")).toBeNull();
    expect(to("Train to the river", "activity")).toBeNull();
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
    expect(
      bookingName({ title: "Check in at the lodge", category: "lodging" }),
    ).toBe("Lodge");
    expect(bookingName({ title: "Dinner at Alma", category: "food" })).toBe(
      "Dinner at Alma",
    );
  });

  it("puts a short number on the stub, and leaves a long one for the desk", () => {
    expect(stubLines("RSV311")).toEqual(["RSV", "311"]);
    expect(stubLines("4417203899")).toEqual(["441", "720", "3899"]);
    expect(stubLines("GMI-20411-88")).toBeNull();
    expect(stubLines("7KQ2M9XWP47KQ")).toBeNull();
    expect(stubLines(" ")).toBeNull();
  });
});
