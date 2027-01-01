import { describe, expect, it } from "vitest";
import { readBookings } from "./several";

// Made up: invented people, places and codes, laid out as such emails are.
const TRIP = { from: "2027-01-01", to: "2027-01-04" };
const read = (email: string) => {
  const plans = readBookings(email, TRIP);
  expect(plans).toHaveLength(1);
  return plans[0];
};

const TABLES: [
  where: string,
  title: string,
  location: string | null,
  email: string,
][] = [
  [
    "in a sentence",
    "Dinner at Juniper Table",
    "18 Maple Street, Sampleton, VT 05672",
    `Hello Maya,
Thank you for booking with Juniper Table. We look forward to welcoming you.
Reservation details
Date: Saturday, January 2, 2027
Time: 7:30 PM
Party size: 2
Reference: 7KQ2M9
18 Maple Street, Sampleton, VT 05672
802-555-0142`,
  ],
  [
    "in the signature only",
    "Dinner at Osteria Volpe",
    "18 Maple Street, Sampleton, VT 05672",
    `Dear Maya,
Your table for 2 is confirmed for Saturday, January 2, 2027 at 7:30 PM.
Confirmation number: 77120
We hold it for 15 minutes.
See you soon,
Osteria Volpe
18 Maple Street
Sampleton, VT 05672
(802) 555-0142`,
  ],
  [
    "under a label",
    "Dinner at Osteria Volpe",
    null,
    `Your booking is confirmed
Venue
Osteria Volpe
Date
Saturday, January 2, 2027
Time
7:30 PM
Guests
2 people
Table for 2
Booking reference
QX7730`,
  ],
  [
    "in who sent it only",
    "Dinner at Osteria Volpe",
    "18 Maple Street, Sampleton, VT 05672",
    `Osteria Volpe
Subject: Reservation confirmation
Hi Maya,
Your table for 2 is confirmed.
Saturday, January 2, 2027 at 7:30 PM
Confirmation number: 77120
18 Maple Street, Sampleton, VT 05672`,
  ],
  [
    "on one line with the address",
    "Dinner at Osteria Volpe",
    "18 Maple Street, Sampleton, VT 05672",
    `Hi Maya,
Your dinner reservation is confirmed.
Saturday, January 2, 2027, 7:30 PM
Party of 2
Confirmation number: 77120
Osteria Volpe | 18 Maple Street, Sampleton, VT 05672 | (802) 555-0142`,
  ],
  [
    "from a site that books for others",
    "Dinner at Osteria Volpe",
    "18 Maple Street, Sampleton, VT 05672",
    `Your reservation is confirmed
Hi Maya, thanks for booking with Google
Osteria Volpe
18 Maple Street, Sampleton, VT 05672
Sat, Jan 2, 2027 · 7:30 PM
Party of 2
Add to calendar
Get directions`,
  ],
  [
    "in the small print only",
    "Dinner at Osteria Volpe",
    null,
    `Hi Maya,
Your table for 2 is booked.
Saturday, January 2, 2027, 7:30 PM
Confirmation number: 77120
Need to change it? Call (802) 555-0142.
© 2026 Osteria Volpe. All rights reserved.`,
  ],
  [
    "nowhere, so none is guessed",
    "Dinner reservation",
    "18 Maple Street, Sampleton, VT 05672",
    `Hi Maya,
Your table for 2 is booked.
Saturday, January 2, 2027, 7:30 PM
Confirmation number: 77120
18 Maple Street, Sampleton, VT 05672
Need to change it? Call (802) 555-0142.`,
  ],
  [
    "in a text message",
    "Dinner at Harbor Thai",
    null,
    `Reminder from Harbor Thai: you have a reservation for 2 people on Sat, Jan 2 at 6:45 PM. See you soon!`,
  ],
  [
    "beside the hotel's",
    "Dinner at Solstice",
    "900 Summit Road, Sampleton, VT 05672",
    `Dear Ms. Sample,
We are pleased to confirm your dinner reservation at Solstice, located in The Example Lodge.
Date: January 2, 2027
Time: 6:45 PM
Guests: 2
Kindly note our resort casual dress code.
Dining Reservations
The Example Lodge
900 Summit Road, Sampleton, VT 05672`,
  ],
  [
    'with an "at" of its own',
    "Dinner at The Kitchen at Mill Pond",
    "22 School Street, Sampleton, VT 05401",
    `Your reservation at The Kitchen at Mill Pond is confirmed.
Table for 2
Saturday, January 2, 2027
6:45 PM
22 School Street, Sampleton, VT 05401`,
  ],
  [
    'with an "on the" of its own',
    "Dinner at Grill on the Green",
    "22 School Street, Sampleton, VT 05401",
    `Hi Maya, your table for 2 at Grill on the Green is booked for Saturday, January 2 at 6:45 PM.
22 School Street, Sampleton, VT 05401`,
  ],
  [
    "in an email copied on an iPhone",
    "Dinner at Saffron Lane",
    "310 Lake Road, Sampleton, VT 05401",
    `\ufffc

Your reservation is confirmed

\ufffc
Saffron Lane

Saturday, January 2, 2027
7:15 PM

Party of 2

Manage reservation <https://www.example.com/r/1>

📍 310 Lake Road, Sampleton, VT 05401`,
  ],
  [
    "in a hotel's own letter",
    "Dinner at The Hearth Room",
    null,
    `The Example Inn
Dining Confirmation
Restaurant: The Hearth Room
Date: 01/02/2027
Time: 7:15 PM
Number of Guests: 2
Reservation ID 90021`,
  ],
  [
    "in another language",
    "Dinner at Chez Colette",
    null,
    `Chez Colette
Bonjour Maya,
Your reservation for 2 people is confirmed for Saturday, January 2, 2027 at 7:15 PM.
À bientôt,
L'équipe de Chez Colette`,
  ],
];

const OUTINGS: [
  where: string,
  title: string,
  location: string | null,
  email: string,
][] = [
  [
    "where the subject only says Spa",
    "Alder Day Spa",
    "18 Maple Street, Sampleton, VT 05672",
    `Alder Day Spa
Subject: Your Spa Appointment
Dear Maya,
We look forward to seeing you.
Sunday, January 3, 2027 at 11:00 AM
Confirmation number: 55120
18 Maple Street, Sampleton, VT 05672`,
  ],
  [
    "over the address",
    "Couples Massage",
    "Alder Day Spa, 18 Maple Street, Sampleton, VT 05672",
    `Your spa booking is confirmed
Sunday, January 3, 2027 at 11:00 AM
Couples Massage, 80 minutes
Confirmation number: 55120
Alder Day Spa
18 Maple Street
Sampleton, VT 05672
(802) 555-0142`,
  ],
  [
    "of a tour, under the date",
    "1-Hour Guided Snowmobile Tour",
    "Green Hollow Snowmobile Tours, 18 Maple Street, Sampleton, Vermont 05672",
    `Your booking is confirmed
Booking #214450987
1-Hour Guided Snowmobile Tour
Sunday, January 3, 2027 at 9:00 AM - 10:00 AM
2 Riders
Green Hollow Snowmobile Tours
18 Maple Street
Sampleton, Vermont 05672
(802) 555-0199`,
  ],
  [
    "of a hall, under the name of the show",
    "The Winter Players",
    "Larkspur Hall, 18 Maple Street, Sampleton, VT 05672",
    `Your order is confirmed
ORDER NUMBER: 88213-GRM41
The Winter Players
Saturday, January 2, 2027 8:00 PM
Larkspur Hall
18 Maple Street, Sampleton, VT 05672
2 Tickets, General Admission`,
  ],
  [
    "nowhere, so none is guessed",
    "Spa",
    "18 Maple Street, Sampleton, VT 05672",
    `Your Spa Appointment
Sunday, January 3, 2027 at 11:00 AM
Confirmation number: 55120
18 Maple Street, Sampleton, VT 05672`,
  ],
  [
    "of a studio",
    "Gentle Flow",
    "Still Water Yoga - Downtown, 22 School Street, Sampleton, VT 05401",
    `Still Water Yoga
Hi Maya,
You're all set for the following class:
Gentle Flow
Sunday, January 3, 2027
9:00 am - 10:00 am EST
Instructor: Robin M.
Still Water Yoga - Downtown
22 School Street
Sampleton, VT 05401`,
  ],
  [
    "of a salon, beside a person's",
    "Blowout with Robin",
    "Glow Room Salon, 22 School Street, Sampleton, VT 05401",
    `Appointment Request Accepted
Maya, your appointment has been accepted by Glow Room Salon.
Blowout with Robin
Sunday, January 3, 2027 at 9:00 AM
Glow Room Salon
22 School Street, Sampleton, VT 05401
802-555-0119`,
  ],
  [
    "where that is all there is",
    "Pine Hill Museum",
    "22 School Street, Sampleton, VT 05401",
    `Order confirmation
Order 90021
Thank you for your purchase from Pine Hill Museum.
General Admission, Adult x 2
Sunday, January 3, 2027, 10:30 AM
22 School Street, Sampleton, VT 05401`,
  ],
  [
    "beside the guest's own",
    "Birch Hollow Spa",
    "71 Church Street, Sampleton, VT 05401",
    `Spa Itinerary
Maya Sample
Sunday, January 3, 2027
11:00 AM Aromatherapy Massage
12:15 PM Quiet Room
Birch Hollow Spa
71 Church Street, Sampleton, VT 05401
Confirmation 88120`,
  ],
  [
    'after "confirmed with"',
    "Studio Nine Hair",
    "310 Lake Road, Sampleton, VT 05401",
    `Appointment confirmed with Studio Nine Hair
Blowout
Sunday, January 3, 2027
10:30 AM EST
310 Lake Road, Sampleton, VT 05401
Powered by Square`,
  ],
  [
    "on a letterhead",
    "Intro to Ice Climbing",
    "Vertical North Guides, 310 Lake Road, Sampleton, VT 05401",
    `Vertical North Guides
Subject: You're confirmed for Intro to Ice Climbing!
Hi Maya,
Sunday, January 3, 2027
8:00 AM - 3:00 PM
Meet at our shop: 310 Lake Road, Sampleton, VT 05401
Order #90021`,
  ],
  [
    "of a ski area",
    "Ski at Birch Notch",
    null,
    `Birch Notch
Order Confirmation
1-Day Lift Ticket, Adult
Valid Sunday, January 3, 2027
Order #90021
Pick up your card at the ticket window.`,
  ],
  [
    "of a ski school",
    "First Timer Ski Lesson",
    "Example Peak Ski & Ride School",
    `Example Peak Ski & Ride School
First Timer Ski Lesson
Sat, Jan 2, 2027, 9:00 AM
Lift tickets are sold separately.
Order #90021`,
  ],
];

describe("whose place a booking is at", () => {
  it.each(TABLES)("a restaurant's name %s", (_, title, location, email) => {
    expect(read(email)).toMatchObject({ title, location });
  });

  it.each(OUTINGS)("a name %s", (_, title, location, email) => {
    expect(read(email)).toMatchObject({ title, location });
  });
});

describe("the lines a mail app puts over an email", () => {
  const LETTER = `Hi Maya,
We look forward to hosting you on Saturday, January 2 at 7:15 PM. Party of 2.`;

  it.each([
    ["Date", "Mon, Dec 28, 2026 at 3:12 PM"],
    ["Sent", "Monday, December 28, 2026 3:12 PM"],
  ])("say who wrote and when, not when to come (%s)", (label, sent) => {
    const email = `FYI

From: Tin Lantern <book@tinlantern.example>
${label}: ${sent}
To: Maya Sample <maya@example.com>
Subject: See you Saturday

${LETTER}`;
    expect(read(email)).toMatchObject({
      title: "Dinner at Tin Lantern",
      day: "2027-01-02",
      start_time: "19:15",
    });
  });

  it("are not the ones on a ticket", () => {
    const ticket = `Example Bus Lines
From: Boston, MA
To: Sampleton, VT
Date: January 1, 2027
Departs 8:15 AM
Arrives 12:05 PM
Bus 4021`;
    expect(read(ticket)).toMatchObject({
      category: "travel",
      day: "2027-01-01",
      start_time: "08:15",
    });
  });
});
