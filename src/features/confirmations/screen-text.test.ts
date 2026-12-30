import { describe, expect, it } from "vitest";
import type { ReadPlan } from "./read";
import { asInMail } from "./screen-text";
import { readBookings } from "./several";

/** As the reader gave them for made-up screenshots of an iPhone. */
const SCREENS: [name: string, read: string, plan: Partial<ReadPlan>][] = [
  [
    "a hotel, with both days side by side",
    `9:41 5G1
Your booking is confirmed
Fernhill Lodge Stowe
412 Example Mountain Road, Stowe, VT 05672,
United States
Check-in Check-out
Fri, Jan 15, 2027 Mon, Jan 18, 2027
From 3:00 PM Until 11:00 AM
Confirmation number: 4821.557.903
PIN code: 7731
3 nights, 1room, 2 adults`,
    {
      title: "Fernhill Lodge Stowe",
      category: "lodging",
      day: "2027-01-15",
      end_day: "2027-01-18",
      start_time: "15:00",
      end_time: "11:00",
      location: "412 Example Mountain Road, Stowe, VT 05672",
      confirmation: "4821.557.903",
    },
  ],
  [
    "a hotel, as a table",
    `2:07 mill 76 70
Birchwood Example Resort & Spa
Thank you, Nora. Your room is booked.
Confirmation 83920177
Check-in Friday, January 15, 2027
Check-out Monday, January 18, 2027
Arrival time 4:00 PM
Departure time 11:00 AM
1746 Example Mountain Road, Stowe, Vermont
05672
802-555-0133`,
    {
      title: "Birchwood Example Resort & Spa",
      end_day: "2027-01-18",
      start_time: "16:00",
      location: "1746 Example Mountain Road, Stowe, Vermont 05672",
      phone: "802-555-0133",
    },
  ],
  [
    "a home, with its address over two lines",
    `9:41 5G 1
Your reservation is
confirmed
You're going to Mont-Tremblant!

Cozy chalet by the lake

Entire home hosted by Example Host
Check-in Checkout

Sun, Jan 17 Tue, Jan 19

4:00 PM 10:00 AM

Address

18 Chemin de I'Exemple, Mont-Tremblant, QC
J8E 1T1, Canada

Confirmation code

HMXQ4RT9ZE`,
    {
      title: "Cozy chalet by the lake",
      day: "2027-01-17",
      end_day: "2027-01-19",
      location: "18 Chemin de l'Exemple, Mont-Tremblant, QC J8E 1T1",
      confirmation: "HMXQ4RT9ZE",
    },
  ],
  [
    "a table, without the logo that wasn't read",
    `9:41 G1
The Copper Kettle
v Reservation confirmed
92 Sat, Jan 16 at 7:30 PM
77 Example Street, Montreal, QC H2Y 1A1
(514) 555-0188
Confirmation #2104498
We have a 15 minute grace period. Please call us if you
are running later than 15 minutes.`,
    {
      title: "Dinner at The Copper Kettle",
      category: "food",
      start_time: "19:30",
      phone: "(514) 555-0188",
      confirmation: "2104498",
    },
  ],
  [
    "a letter, broken where the screen ends",
    `9:41 5G 1
Your Spa Reservation at Nordic Spa Example
From: reservations@example.com
Dear Guest,

Thank you for booking with us. We look forward to
welcoming you on Saturday, January 16, 2027 at
2:00 PM.

Reservation number: SPA-99213

Our address is 280 rue de I'Exemple, Montréal,
QC H2Y 2Cs.`,
    {
      title: "Spa Reservation at Nordic Spa Example",
      day: "2027-01-16",
      start_time: "14:00",
      location: "280 rue de l'Exemple, Montréal, QC",
    },
  ],
  [
    "a tour, its name cut at the hyphen",
    `2:07 mill 76%
Booking confirmed
Dog Sledding Adventure near Mont-
Tremblant
Date Mon, Jan 18, 2027
Time 10:30 AM
Travelers 2 adults
Booking ref. BR-1183920455`,
    {
      title: "Dog Sledding Adventure near Mont-Tremblant",
      day: "2027-01-18",
      start_time: "10:30",
      confirmation: "BR-1183920455",
    },
  ],
  [
    "a ticket with headings side by side",
    `2:07 mill 76 7
EVENT

Example Symphony: Winter
Nights

DATE DOORS
Sat, Jan 16, 2027 7:00 PM
VENUE

Example Concert Hall, 1600 Rue Exemple
Order 5529-1180`,
    { day: "2027-01-16", start_time: "19:00", confirmation: "5529-1180" },
  ],
];

const AROUND = { from: "2027-01-15", to: "2027-01-19" };

describe("words read off a screenshot", () => {
  it.each(SCREENS)("make a booking of %s", (_, read, plan) => {
    const plans = readBookings(asInMail(read), AROUND);
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject(plan);
  });

  it("make two of a flight there and back", () => {
    const read = `2:07 mill 76 70
Your trip is booked
Confirmation code: JBX4KL
Fri, Jan 15, 2027
JFK 8:05 AM - YUL 9:32 AM
JetBlue 2217 - Nonstop
Tue, Jan 19, 2027
YUL 6:40 PM -> JFK 8:15 PM
JetBlue 2218 - Nonstop`;
    const plans = readBookings(asInMail(read), AROUND);
    expect(plans.map(({ title, day }) => [title, day])).toEqual([
      ["Flight to YUL", "2027-01-15"],
      ["Flight to JFK", "2027-01-19"],
    ]);
  });

  it("make nothing of a chat", () => {
    const read = "2:07 mill 76 70\nHey! are we still on for saturday";
    expect(readBookings(asInMail(read), AROUND)).toEqual([]);
  });

  it("keep a time that is the booking's own at the top", () => {
    expect(asInMail("9:15 AM\nFlight AC 8731")).toBe("9:15 AM\nFlight AC 8731");
  });
});
