import { describe, expect, it } from "vitest";
import {
  findConfirmation,
  findDates,
  findTimes,
  plainText,
  readConfirmation,
} from "./read";

// Every confirmation here is made up: invented people, codes and numbers,
// laid out the way these companies' emails usually are.
const trip = { from: "2027-01-01", to: "2027-01-03" };
const read = (text: string) => readConfirmation(text, trip);

const AMTRAK = `Subject: Amtrak: eTicket and Receipt for Your 01/01/2027 Trip - MAYA SAMPLE

SALES RECEIPT
Merchant ID 490000000000
Thank you for choosing Amtrak.

Reservation Number - 4F7C2A
NEW YORK (PENN STATION), NY - WATERBURY-STOWE, VT (Round-Trip) JANUARY 1, 2027

Billing Information
MAYA SAMPLE
Visa ending in 0000

Purchase Summary - Ticket Number 0000000000000
Train 56: NEW YORK (PENN STATION), NY - WATERBURY-STOWE, VT
Depart 11:30 AM, Friday, January 1, 2027
2 COACH SEATS $148.00

Train 57: WATERBURY-STOWE, VT - NEW YORK (PENN STATION), NY
Depart 1:25 PM, Sunday, January 3, 2027
2 COACH SEATS $148.00

Total Charged by Amtrak $296.00
Questions? Call 1-800-872-7245.`;

const AMTRAK_TICKET = `AMTRAK eTicket
RESERVATION NUMBER 4F7C2A
TRAIN NEW YORK (PENN STATION), NY - WATERBURY-STOWE, VT DEPARTS ARRIVES (Fri Jan 1 2027)
56 VERMONTER 11:30 AM 7:43 PM
1 Reserved Coach Seat`;

const FLIGHT = `Your Trip Confirmation
Confirmation Number: GHT4KZ
Passenger: MAYA SAMPLE

Fri, Jan 1, 2027
Delta 5123
New York-Kennedy (JFK) 8:15 AM
Burlington, VT (BTV) 9:40 AM
Seat 14C · Main Cabin

Sun, Jan 3, 2027
Delta 5130
Burlington, VT (BTV) 5:05 PM
New York-Kennedy (JFK) 6:32 PM
Seat 15C · Main Cabin

Check in opens 24 hours before departure.`;

const FLIGHT_SHORT = `JetBlue
Your confirmation code is QWERTY
Flight 1234 JFK → BTV
Fri, Jan 1 Departs 8:15 AM Arrives 9:40 AM
Manage your trip as 24 hours before your flight seats may change.`;

const HOTEL = `Thank you for choosing Fieldstone Lodge.
We look forward to welcoming you.

Confirmation Number: 84412907
Guest: Maya Sample
Check-in: Friday, January 1, 2027 (4:00 PM)
Check-out: Sunday, January 3, 2027 (11:00 AM)
Room: King room with fireplace, 2 adults

Fieldstone Lodge
1200 Mountain Road, Stowe, VT 05672
Phone: (802) 555-0142
Cancel free of charge until December 29, 2026.`;

const HOTEL_TABLE = `Your booking at The Snowline Inn is confirmed
Booking number: 3381.220.947

Check-in Check-out
Fri, Jan 1, 2027 Sun, Jan 3, 2027
from 3:00 PM until 10:30 AM

45 Depot Street
Stowe, VT 05672`;

const SKI = `Stowe Mountain Resort
Thanks for your order, Maya!

Order Confirmation #W48213377

1 x Adult 1-Day Lift Ticket
Valid: Saturday, January 2, 2027
Scan the code at any lift, or pick up at a ticket window.

Order placed December 20, 2026.`;

const OPENTABLE = `OpenTable
Maya, your reservation is confirmed

Harrison's Restaurant
Table for 2 on Saturday, January 2, 2027 at 7:30 PM
Confirmation #2110459873

25 Main Street, Stowe, VT 05672
(802) 555-0177

Need to make a change? Modify or cancel up to 2 hours before.`;

const RESY = `Resy
Your reservation at Doc Ponds is booked.

Sat, Jan 2 at 8:00 PM
Party of 2
Dining Room

294 Mountain Rd
Stowe, VT 05672

We hold tables for 15 minutes.`;

describe("readConfirmation", () => {
  it("reads both trains of an Amtrak round trip", () => {
    const reading = read(AMTRAK);
    expect(reading?.source).toBe("Amtrak");
    expect(reading?.plans).toHaveLength(2);
    expect(reading?.plans[0]).toMatchObject({
      title: "Train to Waterbury-Stowe",
      category: "travel",
      day: "2027-01-01",
      start_time: "11:30",
      location: "Penn Station, New York, NY",
      confirmation: "4F7C2A",
      entry: "Amtrak eTicket",
      entry_ready: true,
    });
    expect(reading?.plans[0].notes).toContain("Amtrak train 56");
    expect(reading?.plans[1]).toMatchObject({
      title: "Train to New York (Penn Station)",
      day: "2027-01-03",
      start_time: "13:25",
      location: "Waterbury-Stowe, VT",
      confirmation: "4F7C2A",
    });
  });

  it("reads the arrival time from an Amtrak ticket", () => {
    const [plan] = read(AMTRAK_TICKET)?.plans ?? [];
    expect(plan).toMatchObject({
      title: "Train to Waterbury-Stowe",
      day: "2027-01-01",
      start_time: "11:30",
      end_time: "19:43",
      confirmation: "4F7C2A",
    });
  });

  it("reads each flight of an airline confirmation", () => {
    const reading = read(FLIGHT);
    expect(reading?.source).toBe("Delta");
    expect(reading?.plans).toHaveLength(2);
    expect(reading?.plans[0]).toMatchObject({
      title: "Flight to BTV",
      category: "travel",
      day: "2027-01-01",
      start_time: "08:15",
      end_time: "09:40",
      location: "JFK airport",
      confirmation: "GHT4KZ",
      entry: "Boarding pass",
      entry_ready: false,
      notes: "Delta 5123 · JFK to BTV",
    });
    expect(reading?.plans[1]).toMatchObject({
      title: "Flight to JFK",
      day: "2027-01-03",
      start_time: "17:05",
      end_time: "18:32",
    });
  });

  it("reads a flight written on one line, and a code of six letters", () => {
    const reading = read(FLIGHT_SHORT);
    expect(reading?.plans).toHaveLength(1);
    expect(reading?.plans[0]).toMatchObject({
      title: "Flight to BTV",
      day: "2027-01-01",
      start_time: "08:15",
      end_time: "09:40",
      confirmation: "QWERTY",
    });
  });

  it("reads a hotel stay with its check-in and check-out", () => {
    const [plan] = read(HOTEL)?.plans ?? [];
    expect(plan).toMatchObject({
      title: "Fieldstone Lodge",
      category: "lodging",
      day: "2027-01-01",
      start_time: "16:00",
      end_day: "2027-01-03",
      end_time: "11:00",
      location: "1200 Mountain Road, Stowe, VT 05672",
      confirmation: "84412907",
      phone: "(802) 555-0142",
    });
  });

  it("reads a hotel stay laid out as a table", () => {
    const [plan] = read(HOTEL_TABLE)?.plans ?? [];
    expect(plan).toMatchObject({
      title: "The Snowline Inn",
      category: "lodging",
      day: "2027-01-01",
      start_time: "15:00",
      end_day: "2027-01-03",
      end_time: "10:30",
      location: "45 Depot Street, Stowe, VT 05672",
    });
  });

  it("reads dates under Arrival and Departure and times on their own lines", () => {
    const [plan] =
      readConfirmation(
        `Reservation confirmed
The Lodge at Spruce Peak
7412 Mountain Road, Stowe, VT 05672

Arrival: Friday, April 9, 2027
Departure: Sunday, April 11, 2027
Check-in time: 4:00 PM
Check-out time: 11:00 AM
Guests: 2 adults
Confirmation number: 55120987`,
        { from: "2027-04-09", to: "2027-04-11" },
      )?.plans ?? [];
    expect(plan).toMatchObject({
      title: "The Lodge at Spruce Peak",
      category: "lodging",
      day: "2027-04-09",
      start_time: "16:00",
      end_day: "2027-04-11",
      end_time: "11:00",
      confirmation: "55120987",
    });
  });

  it("reads a stay that only says arrival and departure", () => {
    const [plan] =
      readConfirmation(
        `Snowdrift Inn (test)
Your room is booked for 2 nights.
Arrival Friday, January 1, 2027 after 3:00 PM
Departure Sunday, January 3, 2027 by 10:00 AM`,
        trip,
      )?.plans ?? [];
    expect(plan).toMatchObject({
      title: "Snowdrift Inn",
      category: "lodging",
      day: "2027-01-01",
      start_time: "15:00",
      end_day: "2027-01-03",
      end_time: "10:00",
    });
  });

  it("keeps a capital The and names that begin like a day or month", () => {
    const named = (opening: string) =>
      readConfirmation(
        `${opening}
Check-in: Friday, January 1, 2027 at 4:00 PM
Check-out: Sunday, January 3, 2027 at 11:00 AM`,
        trip,
      )?.plans[0]?.title;
    // A name alone on its line, with two joining words in a row.
    expect(named("The Inn at the Mountain")).toBe("The Inn at the Mountain");
    expect(named("Lodge on the Lake")).toBe("Lodge on the Lake");
    expect(named("Cabin by the River")).toBe("Cabin by the River");
    expect(named("Thank you for choosing The Lodge at Spruce Peak.")).toBe(
      "The Lodge at Spruce Peak",
    );
    expect(named("Thank you for staying at the Fieldstone Lodge.")).toBe(
      "Fieldstone Lodge",
    );
    expect(named("Thank you for choosing Sun Valley Lodge.")).toBe(
      "Sun Valley Lodge",
    );
    expect(named("Welcome to Marriott Stowe.")).toBe("Marriott Stowe");
    expect(named("Your stay begins soon.")).toBe("Place to stay");
  });

  it("reads a lift ticket as a ski day with the ticket in hand", () => {
    const [plan] = read(SKI)?.plans ?? [];
    expect(plan).toMatchObject({
      title: "Ski at Stowe Mountain Resort",
      category: "activity",
      day: "2027-01-02",
      start_time: null,
      confirmation: "W48213377",
      entry: "Adult 1-Day Lift Ticket",
      entry_ready: true,
    });
  });

  it("reads an OpenTable reservation", () => {
    const reading = read(OPENTABLE);
    expect(reading?.source).toBe("OpenTable");
    expect(reading?.plans[0]).toMatchObject({
      title: "Dinner at Harrison's Restaurant",
      category: "food",
      day: "2027-01-02",
      start_time: "19:30",
      location: "25 Main Street, Stowe, VT 05672",
      confirmation: "2110459873",
      phone: "(802) 555-0177",
      notes: "Table for 2",
    });
  });

  it("reads a Resy reservation whose date has no year", () => {
    const reading = read(RESY);
    expect(reading?.source).toBe("Resy");
    expect(reading?.plans[0]).toMatchObject({
      title: "Dinner at Doc Ponds",
      category: "food",
      day: "2027-01-02",
      start_time: "20:00",
      location: "294 Mountain Rd, Stowe, VT 05672",
      notes: "Table for 2",
    });
  });

  it("reads the same reservation out of an email's HTML", () => {
    const html = `<html><style>p{color:red}</style><body><p>OpenTable</p>
      <p>Maya, your reservation is confirmed</p><h2>Harrison&#39;s Restaurant</h2>
      <table><tr><td>Table for 2 on Saturday, January 2, 2027 at 7:30&nbsp;PM</td></tr>
      <tr><td>Confirmation #2110459873</td></tr></table></body></html>`;
    expect(read(html)?.plans[0]).toMatchObject({
      title: "Dinner at Harrison's Restaurant",
      day: "2027-01-02",
      start_time: "19:30",
      confirmation: "2110459873",
    });
  });

  it("makes what it can of a booking it does not know", () => {
    const reading = read(
      `Subject: Your sleigh ride is confirmed\nGentle Giants Sleigh Rides\nSaturday, January 2, 2027 at 10:00 AM\nBooking reference: GG-20417\n4000 Mountain Road, Stowe, VT 05672`,
    );
    expect(reading?.plans[0]).toMatchObject({
      title: "Sleigh ride",
      day: "2027-01-02",
      start_time: "10:00",
      confirmation: "GG-20417",
      location: "4000 Mountain Road, Stowe, VT 05672",
    });
  });

  it("finds nothing in text that is not a booking", () => {
    expect(read("")).toBeNull();
    expect(read("Remember to water the plants and bring the charger.")).toBe(
      null,
    );
  });
});

describe("the pieces", () => {
  it("settles a date without a year by the trip", () => {
    const days = (text: string, around = trip) =>
      findDates(text, around).map((found) => found.value);
    expect(days("Sat, Jan 2 at 8 PM")).toEqual(["2027-01-02"]);
    expect(days("Dec 30", { from: "2026-12-30", to: "2027-01-02" })).toEqual([
      "2026-12-30",
    ]);
    expect(days("01/02/2027 and 2027-01-03 and 3 Jan 2027")).toEqual([
      "2027-01-02",
      "2027-01-03",
      "2027-01-03",
    ]);
    // An airline's "01JAN" is a date; the time after it is not a day.
    expect(days("Fri, 01JAN 8:15AM")).toEqual(["2027-01-01"]);
    expect(days("You may 2 bags bring")).toEqual([]);
  });

  it("reads times with and without am and pm", () => {
    const times = (text: string) => findTimes(text).map((found) => found.value);
    expect(times("7:30 PM, 8:15AM, 12 a.m., 12:05 p.m., noon, 19:45")).toEqual([
      "19:30",
      "08:15",
      "00:00",
      "12:05",
      "12:00",
      "19:45",
    ]);
  });

  it("takes a code, not the word after the label", () => {
    expect(findConfirmation("Your reservation is confirmed")).toBeNull();
    expect(findConfirmation("ORDER TOTALS $40.00")).toBeNull();
    expect(findConfirmation("Record locator: ABCXYZ")).toBe("ABCXYZ");
    expect(findConfirmation("Itinerary # 7291-4410")).toBe("7291-4410");
  });

  it("keeps line breaks from HTML and drops the styling", () => {
    expect(
      plainText("<div>One</div><style>x{}</style><p>Two &amp; three</p>"),
    ).toBe("One\nTwo & three");
  });
});
