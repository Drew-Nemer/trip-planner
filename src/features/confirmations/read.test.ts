import { describe, expect, it } from "vitest";
import { findDates, findTimes } from "./dates";
import { findConfirmation } from "./details";
import { plainText, readConfirmation } from "./read";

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
  it("knows a station that is named after its town", () => {
    const hall = "New York, NY - Moynihan Train Hall at Penn Station";
    const plans = (between: string, back: string) =>
      read(`Amtrak
Reservation Number - 4F7C2A

Train 291
${between}
Departs 8:15 AM, Friday, January 1, 2027, arrives 11:32 AM

Train 290
${back}
Departs 4:20 PM, Sunday, January 3, 2027, arrives 7:45 PM`)?.plans.map(
        ({ title, location, day, start_time }) =>
          [title, location, day, start_time].join(" | "),
      );
    const both = [
      "Train to Saratoga Springs | Moynihan Train Hall at Penn Station, New York, NY | 2027-01-01 | 08:15",
      "Train to New York | Saratoga Springs, NY | 2027-01-03 | 16:20",
    ];
    for (const to of [" to ", " - "]) {
      const there = `${hall}${to}Saratoga Springs, NY`;
      const back = `Saratoga Springs, NY${to}${hall}`;
      expect(plans(there, back)).toEqual(both);
      expect(plans(there.toUpperCase(), back.toUpperCase())).toEqual(both);
    }
  });

  it("turns the route around for the way back of a round trip", () => {
    const plans = read(`Amtrak round trip
New York, NY to Saratoga Springs, NY
Train 291, Fri Jan 1, 8:15 AM
Train 290, Sun Jan 3, 4:20 PM`)?.plans;
    expect(plans?.map(({ title }) => title)).toEqual([
      "Train to Saratoga Springs",
      "Train to New York",
    ]);
  });

  it("finds the airports with the hours beside them", () => {
    for (const times of [
      "JFK 7:10 AM - BTV 8:32 AM",
      "JFK 7:10 AM\nBTV 8:32 AM",
      "7:10 AM JFK → 8:32 AM BTV",
    ]) {
      expect(
        read(`Confirmation GHT4KZ\nDelta 1482\nFri, Jan 1, 2027\n${times}`)
          ?.plans,
        times,
      ).toMatchObject([
        {
          title: "Flight to BTV",
          location: "JFK airport",
          start_time: "07:10",
          end_time: "08:32",
          confirmation: "GHT4KZ",
        },
      ]);
    }
    // With no airports at all, the airline at least.
    expect(read("Delta 1482 on Fri, Jan 1, 2027")?.plans[0].title).toBe(
      "Delta flight 1482",
    );
  });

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

describe("layouts met in real confirmations", () => {
  // The layouts are real. Every name, place, code and number is made up.
  const plansOf = (text: string) => read(text)?.plans ?? [];

  const TABLE_CARD = `The Copper Kettle
Subject: Your Reservation at The Copper Kettle | Priya Example on 1/2/27
Priya Example
Saturday, January 2, 2027
2 guests · 8:15 PM
manage reservation
|
cancel reservation
add to calendar
Contact
18 Maple Street Stowe, VT 05672
(802) 555-0142
Booking Details
Tables for groups of more than 6 are 2.5 hours. We are happy to hold your table for 15 minutes beyond your reservation time.
Your reservation number is 9K2LM44Q7RXA`;

  it("names the restaurant, not the guest, and counts guests, not minutes", () => {
    expect(plansOf(TABLE_CARD)[0]).toMatchObject({
      title: "Dinner at The Copper Kettle",
      category: "food",
      day: "2027-01-02",
      start_time: "20:15",
      confirmation: "9K2LM44Q7RXA",
      notes: "Table for 2",
    });
    expect(
      plansOf(
        "Resy\nYour table at Ember on Jan 2 at 7 PM\nWe hold it for 15 minutes.",
      )[0].notes,
    ).toBeNull();
  });

  it("knows a table by its guests, whoever sent the email", () => {
    expect(
      plansOf(`Auberge Example
Subject: [Auberge Example] Reservation confirmation
We are pleased to confirm your reservation for Saturday 2 January 2027 at 8:00 PM (2 people) . See you soon!`)[0],
    ).toMatchObject({
      title: "Dinner at Auberge Example",
      category: "food",
      day: "2027-01-02",
      start_time: "20:00",
      notes: "Table for 2",
    });
  });

  it("reads a restaurant named with a number, and a code after ' : '", () => {
    expect(
      plansOf(`OpenTable | 1799 Copper Kettle Reservations
Subject: Your reservation confirmation for 1799 Copper Kettle
Reservation confirmed
1799 Copper Kettle
Table for 3 on Saturday, January 2, 2027 at 8:15 pm
Name : Priya Example
Confirmation # : 50318
See menu | Get directions
18 Maple Street
Stowe, VT 05672`)[0],
    ).toMatchObject({
      title: "Dinner at 1799 Copper Kettle",
      confirmation: "50318",
      notes: "Table for 3",
    });
    expect(
      plansOf(
        "OpenTable\nYour reservation for 12 on Saturday, January 2 at 7 PM",
      )[0].title,
    ).toBe("Dinner reservation");
  });

  it("takes a flight's day from where its times are, not from the small print", () => {
    const receipt = `Delta Air Lines
Subject: Your Flight Receipt - PRIYA EXAMPLE 01JAN27
Confirmation Number
QXRTKV
FLIGHT
SEAT
DELTA 5123
14C
DELTA 5130
15C
Fri, 01JAN
DEPART
ARRIVE
DELTA 5123
Main Cabin (V)
NEW YORK
07:35AM
BURLINGTON
08:50AM
Sun, 03JAN
DEPART
ARRIVE
DELTA 5130
Main Cabin (V)
BURLINGTON
04:15PM
NEW YORK
05:40PM
Beginning May 7, 2025, travelers need a REAL ID.
Issue Date: 15DEC26`;
    const plans = plansOf(receipt);
    expect(plans).toHaveLength(2);
    expect(plans[0]).toMatchObject({
      title: "Flight to Burlington",
      day: "2027-01-01",
      start_time: "07:35",
      end_time: "08:50",
      location: "New York airport",
      confirmation: "QXRTKV",
      notes: "Delta 5123 · New York to Burlington",
    });
    expect(plans[1]).toMatchObject({
      title: "Flight to New York",
      day: "2027-01-03",
      start_time: "16:15",
    });
  });

  it("reads a stay whose dates are stacked above its check-in", () => {
    expect(
      plansOf(`Fernhill Rooms
Subject: You're All Set: Reservation Confirmation #77120AB332415
Your Reservation Is Confirmed, Priya!
Fernhill Rooms Stowe By The Notch
210 Old Mill Road, Stowe, VT 05672 US
(802) 555-0199
Confirmation Number: 77120AB332415
JAN 01
FRI
2027
JAN 03
SUN
2027
Hotel Details
Directions
Reservation Details
1 Room(s) / 2 Night(s)
Check-In
3:00 p.m.
Checkout
11:00 a.m.
Cancel 48 Hours prior to 4pm day of arrival to avoid a charge.
Sweepstakes begins November 2, 2026 and ends May 1, 2027. Arrival required by November 2, 2026 with departure by May 1, 2027.`)[0],
    ).toMatchObject({
      title: "Fernhill Rooms Stowe By The Notch",
      category: "lodging",
      day: "2027-01-01",
      start_time: "15:00",
      end_day: "2027-01-03",
      end_time: "11:00",
      confirmation: "77120AB332415",
      phone: "(802) 555-0199",
    });
  });

  it("makes no train out of mail about one", () => {
    expect(
      read(`Amtrak
REFUND RECEIPT Purchased: 12/20/2026 4:02 PM PT Modified: 12/22/2026 9:40 AM PT
Reservation Number - 4F7C2A
Total Refunded $64.00
Reservation Canceled`),
    ).toBeNull();
    expect(
      read(`Amtrak
Your offer has been modified.
Reservation #: 4F7C2A
Date: | Jan 1, 2027
Train: | 99 Example Regional
Business Class offer amount: $45`),
    ).toBeNull();
  });

  it("looks past the header of a forwarded email", () => {
    const forwarded = (body: string) =>
      plansOf(`Sam Example
Subject: Fwd: Stay booked - Fri, Jan 1 - (Itinerary # 55501234)
---------- Forwarded message ---------
From: Rooms Example <rooms@rooms.example>
Date: Sun, Dec 6, 2026 at 9:12 AM
Subject: Stay booked - Fri, Jan 1 - (Itinerary # 55501234)
To: <sam@mail.example>

${body}`);
    // Neither the day it was sent nor an advert below is the booking.
    expect(
      forwarded(`All set. Your hotel is confirmed.
View full itinerary
Birchwood Hollow Campground
Expedia itinerary: 55501234
Check-in
Check-out
Fri, Jan 1
Sun, Jan 3
Check-in time starts at 3 PM
10:15 AM
We found you member deals
Hotel Advert
9.1/10 Good`)[0],
    ).toMatchObject({
      title: "Birchwood Hollow Campground",
      category: "lodging",
      day: "2027-01-01",
      start_time: "15:00",
      end_day: "2027-01-03",
      end_time: "10:15",
      confirmation: "55501234",
    });
  });

  it("settles a forwarded booking's year by when it was first sent", () => {
    const dated = (sent: string) =>
      plansOf(`Begin forwarded message:

From: The Copper Kettle <hello@kettle.example>
Subject: Your table at The Copper Kettle
Date: ${sent}
To: Sam <sam@mail.example>

Table for 2 on Sat, Jan 2 at 7:30 PM`)[0]?.day;
    expect(dated("December 20, 2026 at 9:12:30 AM EST")).toBe("2027-01-02");
    expect(dated("December 20, 2025 at 9:12:30 AM EST")).toBe("2026-01-02");
  });

  it("reads a flight whose number comes after its route and times", () => {
    expect(
      plansOf(`Flights Example
Subject: Lyon flight booking confirmed
You're flying to Lyon
Customer reference
40-555000123
Dublin (DUB) to Lyon (LYS)
Sat, Jan 2 · 6:40 AM - Sat, Jan 2 · 9:55 AM
Direct · 2h 15m · Economy
easyJet · U21234
Booking reference: KQXRT6T
Total price for 2 travelers: US$400.00`)[0],
    ).toMatchObject({
      title: "Flight to LYS",
      category: "travel",
      day: "2027-01-02",
      start_time: "06:40",
      end_time: "09:55",
      location: "DUB airport",
      confirmation: "KQXRT6T",
      notes: "easyJet 1234 · DUB to LYS",
    });
  });

  it("does not take a tax number for a flight", () => {
    expect(
      plansOf(`Table Example
Reservation confirmed at Chez Exemple
Saturday, January 2 at 7:30 PM, 2 people
VAT number: FR 55 494 447 000, BA 12`)[0],
    ).toMatchObject({ category: "food", title: "Dinner at Chez Exemple" });
  });

  it("reads French addresses and phone numbers from abroad", () => {
    const place = (lines: string) =>
      plansOf(`Your table at Chez Exemple
Saturday, January 2 at 7:30 PM, 2 people
${lines}
500 W Sample Street, Third Floor, New York, NY 10001`)[0];
    expect(place("9, rue Exemple 75009 Paris\n+33140000142")).toMatchObject({
      location: "9, rue Exemple 75009 Paris",
      phone: "+33140000142",
    });
    expect(
      place("12 Quai des Beaux Exemples Paris, IDF 75011\n+33 1 40 00 01 42"),
    ).toMatchObject({
      location: "12 Quai des Beaux Exemples Paris",
      phone: "+33 1 40 00 01 42",
    });
    expect(place("7 Rue de l'Exemple\n75011 Paris\nVisit").location).toBe(
      "7 Rue de l'Exemple, 75011 Paris",
    );
    expect(place("30 Avenue Exemple, 75017 Paris").location).toBe(
      "30 Avenue Exemple, 75017 Paris",
    );
    // An American avenue keeps its town.
    expect(place("25 Avenue A, New York, NY 10009").location).toBe(
      "25 Avenue A, New York, NY 10009",
    );
  });

  it("reads a table laid out as Date, Hour and People", () => {
    expect(
      plansOf(`Exemple
Subject: Confirmation of your reservation at Exemple
Reservation confirmed
Exemple
9, rue Exemple 75009 Paris
Get directions
Date
Saturday, 2 January
Hour
7:30 PM
People
2 people
Cancel my reservation`)[0],
    ).toMatchObject({
      title: "Dinner at Exemple",
      day: "2027-01-02",
      start_time: "19:30",
      notes: "Table for 2",
    });
  });

  it("does not take the day a stay was booked for the day it starts", () => {
    expect(
      plansOf(`Hotel Exemple
Subject: Booking confirmation - Reference: QBXXSM - Hotel Exemple
Reservation registered on Sunday, December 20, 2026 1:15 PM
Reference QBXXSM
Stay from Friday, January 1, 2027 to Sunday, January 3, 2027 - 2 nights
Thank you for choosing Hotel Exemple for your stay.
Check-in (from 03:00 PM)
Friday, January 1, 2027
Check-out (until 12:00 PM)
Sunday, January 3, 2027`)[0],
    ).toMatchObject({
      title: "Hotel Exemple",
      day: "2027-01-01",
      start_time: "15:00",
      end_day: "2027-01-03",
      end_time: "12:00",
      confirmation: "QBXXSM",
    });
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
    // A year of two digits run on, and one below a day of the week.
    expect(days("01JAN27, JAN 02\nSAT\n2027")).toEqual([
      "2027-01-01",
      "2027-01-02",
    ]);
  });

  it("settles a date without a year by when the email was written", () => {
    const day = (written: string) =>
      findDates("Sat, Jan 2", { ...trip, written })[0].value;
    expect(day("2026-12-20")).toBe("2027-01-02");
    // Last winter's booking is not this winter's.
    expect(day("2025-12-20")).toBe("2026-01-02");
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
    expect(findConfirmation("Confirmation # : 50318")).toBe("50318");
  });

  it("keeps line breaks from HTML and drops the styling", () => {
    expect(
      plainText("<div>One</div><style>x{}</style><p>Two &amp; three</p>"),
    ).toBe("One\nTwo & three");
    expect(
      plainText(
        "<head><title>Template</title></head><!--[if mso]><b>96</b><![endif]--><p>Let&#x2019;s go &rarr; (802) 555&#8209;0142&zwnj;</p>",
      ),
    ).toBe("Let's go → (802) 555-0142");
  });
});

describe("free to cancel", () => {
  const STAY = `Your reservation is confirmed
The Example Lodge
Confirmation number: 48213907
Check-in: Friday, January 1, 2027, 4:00 PM
Check-out: Sunday, January 3, 2027, 11:00 AM
Rooms: 1`;

  it("reads until when a stay can be cancelled for free", () => {
    const [stay] =
      read(`${STAY}\nFree cancellation until December 30, 2026, 4:00 PM`)
        ?.plans ?? [];
    expect(stay).toMatchObject({
      day: "2027-01-01",
      end_day: "2027-01-03",
      cancel_day: "2026-12-30",
      cancel_time: "16:00",
    });
  });

  it("leaves it open when the words give no date", () => {
    const [stay] =
      read(`${STAY}\nFree cancellation up to 48 hours before arrival`)?.plans ??
      [];
    expect(stay).toMatchObject({ cancel_day: null, cancel_time: null });
  });
});

describe("an airline that is not listed", () => {
  const LETTER = `Your booking is confirmed
Booking reference: QK7PLM
Flight EX 214
Friday, January 1, 2027
Depart JFK 9:10 AM
Arrive BTV 10:25 AM`;

  const plans = (text: string) => read(text)?.plans ?? [];

  it("is still a flight", () => {
    expect(plans(LETTER)).toMatchObject([
      {
        category: "travel",
        day: "2027-01-01",
        start_time: "09:10",
        end_time: "10:25",
        confirmation: "QK7PLM",
      },
    ]);
    expect(plans(LETTER)[0].notes).toContain("EX 214");
    expect(plans(LETTER.replace("EX 214", "No 214"))[0].category).toBe(
      "travel",
    );
  });

  it("is not read from a day or an hour", () => {
    const found = plans(`Balloon flight on 2 January 2027 at 7:30 AM
Confirmation: BF-20418`);
    expect(found[0].title).not.toMatch(/flight 2$/i);
  });
});

describe("a coach line that labels its times", () => {
  const plansOf = (text: string) => read(text)?.plans ?? [];
  const ticket = `Your booking is confirmed
Example Coach Lines
Booking reference: EXC4821
Boston South Station to Stowe
Friday, January 1, 2027
Departs 2:40 PM
Arrives 6:15 PM
Tickets: 1 adult`;

  it("reads when it leaves, when it gets in and between where", () => {
    const [bus] = plansOf(ticket);
    expect(bus).toMatchObject({
      title: "Bus to Stowe",
      category: "travel",
      day: "2027-01-01",
      start_time: "14:40",
      end_time: "18:15",
      location: "Boston South Station",
      confirmation: "EXC4821",
    });
  });

  it("reads the way back as a second one", () => {
    const plans = plansOf(`Your bus tickets
Booking reference: EXC4821
Outbound: Boston to Stowe
Friday, January 1, 2027
Departure: 2:40 PM
Arrival: 6:15 PM
Return: Stowe to Boston
Sunday, January 3, 2027
Departure: 3:00 PM
Arrival: 6:40 PM
Total $96.00`);
    expect(plans).toMatchObject([
      { title: "Bus to Stowe", day: "2027-01-01", start_time: "14:40" },
      { title: "Bus to Boston", day: "2027-01-03", end_time: "18:40" },
    ]);
  });
});
