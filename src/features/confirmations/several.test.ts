import { describe, expect, it } from "vitest";
import { readBookings } from "./several";

// Made up: invented people, codes and numbers, laid out as such emails are.
const trip = { from: "2027-01-01", to: "2027-01-03" };
const read = (...letters: string[]) =>
  readBookings(letters.join("\n\n"), trip).map(
    ({ title, day, start_time, end_day, confirmation }) =>
      [title, day, start_time, end_day, confirmation].join(" "),
  );

const FLIGHT = `Your Trip Confirmation
Confirmation Number: GHT4KZ

Fri, Jan 1, 2027
Delta 5123
New York-Kennedy (JFK) 8:15 AM
Burlington, VT (BTV) 9:40 AM

Sun, Jan 3, 2027
Delta 5130
Burlington, VT (BTV) 5:05 PM
New York-Kennedy (JFK) 6:32 PM

Check in opens 24 hours before departure. Check out our hotel deals.`;
const FLIGHTS = [
  "Flight to BTV 2027-01-01 08:15  GHT4KZ",
  "Flight to JFK 2027-01-03 17:05  GHT4KZ",
];

const HOTEL = `Thank you for choosing Fieldstone Lodge.

Confirmation Number: 84412907
Check-in: Friday, January 1, 2027 (4:00 PM)
Check-out: Sunday, January 3, 2027 (11:00 AM)
Room: King room, 2 adults

Fieldstone Lodge
1200 Mountain Road, Stowe, VT 05672

Dinner at our restaurant: call us from 5:00 PM. Party of 8 or more by request.`;
const STAY = "Fieldstone Lodge 2027-01-01 16:00 2027-01-03 84412907";

const TABLE = `Resy
Your reservation at Doc Ponds is booked.

Sat, Jan 2 at 8:00 PM
Party of 2
Dining Room

294 Mountain Rd
Stowe, VT 05672`;
const DINNER = "Dinner at Doc Ponds 2027-01-02 20:00  ";

const TOUR = `Lake Sample Boat Tours
Your tour is confirmed

Sunset boat tour
Saturday, January 2, 2027 at 3:30 PM
2 adults
Booking reference: LS-48213

Meet us at the dock 15 minutes before.`;

describe("a paste with bookings of several sellers", () => {
  it("reads a flight and a hotel, whichever comes first", () => {
    expect(read(FLIGHT, HOTEL)).toEqual([...FLIGHTS, STAY]);
    expect(read(HOTEL, FLIGHT)).toEqual([STAY, ...FLIGHTS]);
  });

  it("reads three", () => {
    expect(read(FLIGHT, HOTEL, TABLE)).toEqual([...FLIGHTS, STAY, DINNER]);
    expect(read(TABLE, FLIGHT, HOTEL)).toEqual([DINNER, ...FLIGHTS, STAY]);
  });

  it("reads a restaurant and a tour", () => {
    const boat = "Sunset boat tour 2027-01-02 15:30  LS-48213";
    expect(read(TABLE, TOUR)).toEqual([DINNER, boat]);
    expect(read(TOUR, TABLE)).toEqual([boat, DINNER]);
    expect(read(HOTEL, TOUR)).toEqual([STAY, boat]);
    expect(read(TOUR)).toEqual([boat]);
    // Whose boat it is stands where it is.
    expect(readBookings(TOUR, trip)[0].location).toBe("Lake Sample Boat Tours");
  });

  it("keeps the seller's name with the thanks under it", () => {
    const ticket = `Stowe Mountain Resort
Thanks for your order, Maya!

Order Confirmation #W48213377

1 x Adult 1-Day Lift Ticket
Valid: Saturday, January 2, 2027`;
    const day = "Ski at Stowe Mountain Resort 2027-01-02   W48213377";
    expect(read(HOTEL, ticket)).toEqual([STAY, day]);
    expect(read(FLIGHT, ticket)).toEqual([...FLIGHTS, day]);
  });

  it("knows a table by its guests", () => {
    const table = `Auberge Example
We are pleased to confirm your reservation for Saturday 2 January 2027 at 8:00 PM (2 people). See you soon!`;
    const dinner = "Dinner at Auberge Example 2027-01-02 20:00  ";
    expect(read(HOTEL, table)).toEqual([STAY, dinner]);
    expect(read(table, HOTEL)).toEqual([dinner, STAY]);
  });

  it("reads two hotels, one after the other", () => {
    const next = `Your booking at The Snowline Inn is confirmed
Booking number: 3381.220

Check-in: Sunday, January 3, 2027 (3:00 PM)
Check-out: Monday, January 4, 2027 (10:00 AM)`;
    expect(read(HOTEL, next)).toEqual([
      STAY,
      "The Snowline Inn 2027-01-03 15:00 2027-01-04 3381.220",
    ]);
  });

  it("reads notes with a line for each", () => {
    const notes = `Delta 5123 JFK to BTV Fri Jan 1 8:15 AM - 9:40 AM
Snowline Inn
Check-in Jan 1 3:00 PM, check-out Jan 3 10:00 AM, confirmation 338122`;
    expect(read(notes)).toEqual([
      "Flight to BTV 2027-01-01 08:15  ",
      "Snowline Inn 2027-01-01 15:00 2027-01-03 338122",
    ]);
  });

  it("keeps a stay whose name it can't find", () => {
    const stay = `Booking confirmation
Booking number: 99887766
Check-in: Friday, January 1, 2027 (4:00 PM)
Check-out: Sunday, January 3, 2027 (11:00 AM)`;
    const nameless = "Place to stay 2027-01-01 16:00 2027-01-03 99887766";
    expect(read(FLIGHT, stay)).toEqual([...FLIGHTS, nameless]);
    // The flight doesn't take the number of the stay above it.
    expect(read(stay, FLIGHT)).toEqual([nameless, ...FLIGHTS]);
  });

  it("gives each its own last day to cancel", () => {
    const until = "Cancel free of charge until December 29, 2026.";
    const found = readBookings([FLIGHT, HOTEL, until].join("\n\n"), trip);
    expect(found.map(({ cancel_day }) => cancel_day)).toEqual([
      null,
      null,
      "2026-12-29",
    ]);
  });

  it("leaves one letter as one booking", () => {
    expect(read(FLIGHT)).toEqual(FLIGHTS);
    expect(read(HOTEL)).toEqual([STAY]);
    expect(read(TABLE)).toEqual([DINNER]);
    expect(read("Nothing of the kind.")).toEqual([]);
  });
});
