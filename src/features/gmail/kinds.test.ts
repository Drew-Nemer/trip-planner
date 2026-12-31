import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { readAll } = await import("./search");

// One made-up email of every kind of booking, laid out the way these
// companies' emails usually are. Every name, code and number is invented.
const around = { from: "2027-01-01", to: "2027-01-04" };

const b64 = (text: string) => Buffer.from(text).toString("base64url");
const mail = (from: string, subject: string, plain: string, html?: string) => ({
  mimeType: "multipart/alternative",
  headers: [
    { name: "From", value: from },
    { name: "Subject", value: subject },
    { name: "Date", value: "Sun, 20 Dec 2026 10:12:00 -0500" },
  ],
  parts: [
    ...(plain ? [{ mimeType: "text/plain", body: { data: b64(plain) } }] : []),
    ...(html ? [{ mimeType: "text/html", body: { data: b64(html) } }] : []),
  ],
});
const row = (cells: string[]) =>
  `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
const EMAILS: Record<string, ReturnType<typeof mail>> = {
  united: mail(
    "United Airlines <Receipts@united.com>",
    "eTicket Itinerary and Receipt for Confirmation KM4T7Q",
    "",
    `<table>${row(["Sun, Dec 20, 2026"])}${row(["Thank you for choosing United."])}${row(["Confirmation Number:", "KM4T7Q"])}${row(["Flight 1 of 2 UA3412", "Class: United Economy (K)"])}${row(["Fri, Jan 01, 2027", "Fri, Jan 01, 2027"])}${row(["10:15 AM", "11:38 AM"])}${row(["New York/Newark, NJ, US (EWR)", "Burlington, VT, US (BTV)"])}${row(["Flight 2 of 2 UA3455", "Class: United Economy (L)"])}${row(["Mon, Jan 04, 2027", "Mon, Jan 04, 2027"])}${row(["06:05 PM", "07:40 PM"])}${row(["Burlington, VT, US (BTV)", "New York/Newark, NJ, US (EWR)"])}</table><a href="https://www.united.example/trip?c=1">Manage your trip</a>`,
  ),
  southwest: mail(
    "Southwest Airlines <southwestairlines@ifly.southwest.com>",
    "You're going to Burlington on 01/01 (2XK9QP)!",
    `Hi Maya,
We're looking forward to flying together! It can't come soon enough.
JANUARY 1 - JANUARY 4
BWI ✈ BTV
Baltimore/Washington to Burlington
Confirmation # 2XK9QP
Your itinerary
Flight 1: Friday, 01/01/2027
Est. Travel Time: 1h 35m
Wanna Get Away
FLIGHT # 2214
DEPARTS
BWI 09:20AM
Baltimore/Washington, MD
ARRIVES
BTV 10:55AM
Burlington, VT
Flight 2: Monday, 01/04/2027
FLIGHT # 1187
DEPARTS
BTV 04:10PM
Burlington, VT
ARRIVES
BWI 05:50PM
Baltimore/Washington, MD`,
  ),
  bus: mail(
    "Greyhound <noreply@greyhound.com>",
    "Your booking confirmation 318 442 9901",
    `Thanks for booking with Greyhound
Booking Number: 3184429901
Friday, January 1, 2027
9:00 AM New York Port Authority Bus Terminal
625 8th Ave, New York, NY 10018
4:35 PM Burlington (Burlington International Airport)
1200 Airport Dr, South Burlington, VT 05403
1 Adult
Bus GLI 0512`,
  ),
  amtrak: mail(
    "Amtrak <etickets@amtrak.com>",
    "Amtrak: eTicket and Receipt for Your 01/01/2027 Trip - MAYA SAMPLE",
    "",
    `<table>${row(["SALES RECEIPT"])}${row(["Reservation Number - 4F7C2A"])}${row(["NEW YORK (MOYNIHAN TRAIN HALL AT PENN STA.), NY - WATERBURY-STOWE, VT (One-Way) JANUARY 1, 2027"])}${row(["Train 56: NEW YORK (MOYNIHAN TRAIN HALL AT PENN STA.), NY - WATERBURY-STOWE, VT"])}${row(["Depart 11:30 AM, Friday, January 1, 2027"])}${row(["1 COACH SEAT", "$74.00"])}</table><a href="https://www.amtrak.example/trip">Modify trip</a>`,
  ),
  airbnb: mail(
    "Airbnb <automated@airbnb.com>",
    "Reservation confirmed for Stowe, VT",
    `Your reservation is confirmed
You're going to Stowe!
Cozy Cabin near Mountain Road
Entire home hosted by Robin
Check-in
Friday, Jan 1
4:00 PM
Checkout
Monday, Jan 4
11:00 AM
Address
77 Pine Hollow Lane, Stowe, VT 05672, USA
Guests
2 adults
Confirmation code
HMXK4T92QZ
Cancellation policy
Free cancellation before December 27 at 4:00 PM.`,
    `<p>Your reservation is confirmed</p><a href="https://www.airbnb.example/trips/9">View full itinerary</a>`,
  ),
  booking: mail(
    "Booking.com <noreply@booking.com>",
    "🛄 Thanks! Your booking is confirmed at The Snowline Inn",
    `Thanks, Maya! Your booking in Stowe is confirmed.
The Snowline Inn is expecting you on January 1, 2027
Confirmation number: 4471.902.338
PIN code: 1234 (Confidential)
Your reservation 3 nights, 1 room
Check-in Friday, January 1, 2027 (3:00 PM - 10:00 PM)
Check-out Monday, January 4, 2027 (until 10:30 AM)
Location 45 Depot Street, Stowe, VT 05672, United States
Phone +1 802 555 0142
You can cancel for free until December 30, 2026 11:59 PM [EST].`,
  ),
  hotel: mail(
    "Marriott Reservations <reservations@res-marriott.com>",
    "Reservation Confirmation #81234567 for Courtyard Burlington Harbor",
    "",
    `<p>Courtyard Burlington Harbor</p><p>25 Cherry Street, Burlington, Vermont 05401 USA</p><p>+1-802-555-0110</p><p>Reservation Confirmation: 81234567</p><table>${row(["Check-In:", "Friday, January 1, 2027"])}${row(["Check-Out:", "Monday, January 4, 2027"])}${row(["Check-In Time:", "03:00 PM"])}${row(["Check-Out Time:", "11:00 AM"])}</table><a href="https://www.marriott.example/r">Modify or cancel reservation</a>`,
  ),
  openTable: mail(
    "OpenTable <member_services@opentable.com>",
    "Your reservation confirmation for Harrison's Restaurant",
    `Harrison's Restaurant & Bar
Reservation confirmed
Maya, we have you down for:
Table for 2 on Saturday, January 2, 2027 at 7:30 pm
Name: Maya Sample
Confirmation #: 2110459873
25 Main Street
Stowe, VT 05672
(802) 555-0177`,
    `<p>Harrison's Restaurant &amp; Bar</p><a href="https://www.opentable.example/b/1">Modify</a> <a href="https://www.opentable.example/b/2">Cancel</a>`,
  ),
  tock: mail(
    "Tock <no-reply@exploretock.com>",
    "Your reservation at Hen of the Wood is confirmed",
    `Hen of the Wood
Dinner
Sunday, January 3, 2027 at 6:15 PM
Party of 2
Confirmation number: TOCK-R-9KX2M4
14 South Main Street, Waterbury, VT 05676`,
  ),
  viator: mail(
    "Viator <booking@t1.viator.com>",
    "Your booking is confirmed: Sleigh Ride with Hot Cocoa (BR-1183492207)",
    `Maya, your booking's confirmed!
Horse-Drawn Sleigh Ride with Hot Cocoa
Booking Reference: BR-1183492207
Sat, Jan 2, 2027
2:00 PM
2 Adults
Meeting point
Trailside Stables, 890 Meadow Road, Stowe, VT 05672, USA
Operated by Trailside Stables
Phone: +1 802 555 0163
Free cancellation before Jan 1, 2:00 PM (local time)`,
    `<p>Your booking's confirmed</p><a href="https://www.viator.example/t/1">View ticket</a><a href="https://www.viator.example/m/1">Manage booking</a>`,
  ),
  getYourGuide: mail(
    "GetYourGuide <do-not-reply@notification.getyourguide.com>",
    "Booking confirmed – GYG48R3TWX9A",
    `Hi Maya, great news! Your booking is confirmed.
Ben & Jerry's Factory Tour and Tasting
Date: January 2, 2027
Time: 10:30 AM
Number of participants: 2 x Adults
Reference number: GYG48R3TWX9A
Meeting point: 1281 Waterbury-Stowe Rd, Waterbury, VT 05676`,
  ),
  fareHarbor: mail(
    "Green Peak Snowmobile Tours <messages@fareharbor.com>",
    "Booking #214450987 Confirmed",
    `Your booking is confirmed
Booking #214450987
1-Hour Guided Snowmobile Tour
Sunday, January 3, 2027 at 9:00 AM – 10:00 AM
2 Riders
Green Peak Snowmobile Tours
5781 Mountain Road
Stowe, Vermont 05672
(802) 555-0199
Please arrive 30 minutes early.`,
  ),
  ticketmaster: mail(
    "Ticketmaster <customer_support@email.ticketmaster.com>",
    "You're In! Your Winter Lights Concert Ticket Confirmation",
    `You're in!
Order # 21-40551/NY3
Winter Lights Concert
Sat · Jan 02, 2027 · 8:00 PM
Flynn Center for the Performing Arts, Burlington, Vermont
2x Mobile Tickets
Section ORCH, Row H, Seats 5 - 6`,
    `<p>You're in!</p><a href="https://www.ticketmaster.example/o/1">View Tickets</a>`,
  ),
  eventbrite: mail(
    "Eventbrite <orders@eventbrite.com>",
    "Your Tickets for First Night Fireworks",
    `Maya, you've got tickets!
First Night Fireworks
1 x General Admission
Order total: Free
Friday, January 1, 2027 from 6:00 PM to 9:00 PM (EST)
Waterfront Park
20 Lake Street, Burlington, VT 05401
Order #9318820447`,
  ),
  lift: mail(
    "Epic Pass <noreply@e.epicpass.com>",
    "Your Order Confirmation - 4410298",
    `Thank You For Your Order
Order Number: 4410298
Stowe Mountain Resort
1-Day Adult Lift Ticket
Start Date: 1/2/2027
Quantity: 2
7416 Mountain Road, Stowe, VT 05672`,
  ),
  museum: mail(
    "Shelburne Museum <tickets@shelburnemuseum.example>",
    "Your tickets: Winter Lights at Shelburne Museum",
    `Thank you for your purchase!
Winter Lights at Shelburne Museum
Admission: Sunday, January 3, 2027, 5:00 PM entry
Order number 7739120
2 Adult tickets
6000 Shelburne Road, Shelburne, VT 05482`,
  ),
  car: mail(
    "Enterprise <reservations@enterprise.com>",
    "Reservation Confirmed: 1744209385",
    `Your reservation is confirmed
Confirmation Number: 1744209385
Pick-up
Friday, January 1, 2027 at 12:00 PM
Burlington International Airport
1200 Airport Drive, South Burlington, VT 05403
(802) 555-0121
Return
Monday, January 4, 2027 at 3:00 PM
Burlington International Airport
Vehicle Class: Midsize SUV`,
  ),
  spa: mail(
    "The Spa at Fieldstone Lodge <spa@fieldstone.example>",
    "Appointment confirmation",
    `Dear Maya, your appointment is confirmed.
Deep Tissue Massage, 60 minutes
Sunday, January 3, 2027 at 11:00 AM
Confirmation: 55120
Fieldstone Lodge, 1200 Mountain Road, Stowe, VT 05672
(802) 555-0142`,
  ),
  flixBus: mail(
    "FlixBus <noreply@booking.flixbus.com>",
    "Your FlixBus booking #3184 220 117",
    `Thanks for booking!
Booking number: 3184220117
Your trip from New York to Burlington
Fri, 01/01/2027
08:15 AM New York Midtown (31st St & 8th Ave)
Direct bus 2658
02:55 PM Burlington (Cherry St)
Passengers: 1 Adult
Mon, 01/04/2027
03:30 PM Burlington (Cherry St)
10:20 PM New York Midtown (31st St & 8th Ave)`,
  ),
  vrbo: mail(
    "Vrbo <sender@messages.homeaway.com>",
    "Your reservation is confirmed! HA-7QK2ZP",
    `Pack your bags, Maya! Your reservation is confirmed.
Mountain View Chalet with Hot Tub
Reservation ID: HA-7QK2ZP
Arrive
Fri, Jan 1, 2027
4:00 PM
Depart
Mon, Jan 4, 2027
10:00 AM
Address
310 Ridge Road, Stowe, VT 05672
Guests: 2 adults`,
  ),
  hertz: mail(
    "Hertz Reservations <reservations@emails.hertz.com>",
    "My Hertz Reservation K41185520B3",
    `Thanks for traveling at the speed of Hertz, MAYA
Your Confirmation Number is: K41185520B3
Pickup Location
Burlington International Airport
1200 Airport Drive
South Burlington, VT 05403
Pickup Time
Fri, Jan 01, 2027 at 11:30 AM
Return Location
Burlington International Airport
Return Time
Mon, Jan 04, 2027 at 04:00 PM
Your Vehicle
Midsize SUV (Toyota RAV4 or similar)`,
  ),
  jetBlue: mail(
    "JetBlue Reservations <jetblueairways@email.jetblue.com>",
    "JetBlue booking confirmation for MAYA SAMPLE - ZXCVBN",
    "",
    `<h1>Check out the details for your trip.</h1><p>Your JetBlue confirmation code is</p><p>ZXCVBN</p><table>${row(["JFK", "BTV"])}${row(["New York, NY", "Burlington, VT"])}${row(["Terminal: 5"])}${row(["Date", "Fri, Jan 01"])}${row(["Departs", "10:05am"])}${row(["Arrives", "11:29am"])}${row(["Flight", "174"])}${row(["BTV", "JFK"])}${row(["Burlington, VT", "New York, NY"])}${row(["Date", "Mon, Jan 04"])}${row(["Departs", "6:45pm"])}${row(["Arrives", "8:12pm"])}${row(["Flight", "475"])}</table><a href="https://www.jetblue.example/m">Manage trip</a>`,
  ),
  axs: mail(
    "AXS <noreply@axs.com>",
    "Your AXS Order Confirmation",
    `Your order is confirmed
ORDER NUMBER: 88213-GRM41
Grace Potter
Saturday, January 2, 2027 8:00 PM
Higher Ground Ballroom
1214 Williston Rd, South Burlington, VT 05403
2 Tickets, General Admission`,
  ),
  lesson: mail(
    "Stowe Mountain Resort <reservations@vailresorts.com>",
    "Your Ski School Reservation",
    `Thank you, Maya. Your reservation is confirmed.
Confirmation: 60118842
Adult First Timer Ski Lesson, Half Day
Saturday, January 2, 2027
9:30 AM - 12:00 PM
Spruce Peak Base Lodge, 7416 Mountain Road, Stowe, VT 05672`,
  ),
  expedia: mail(
    "Expedia.com <expedia@eg.expedia.com>",
    "Your Stowe itinerary confirmed",
    `Your reservation is booked and confirmed.
Expedia itinerary: 72038841199021
Trailhead Inn
Fri, Jan 1, 2027 - Mon, Jan 4, 2027
1 room | 3 nights
88 Depot Street, Stowe, VT, 05672 United States of America
Tel: 1 (802) 555-0118
Check-in time starts at 3 PM
Check-out time is 11 AM`,
  ),
};

const read = (name: string) => readAll([EMAILS[name]], around).plans;

describe("each kind of booking email", () => {
  it.each([
    [
      "amtrak",
      {
        category: "travel",
        title: "Train to Waterbury-Stowe",
        day: "2027-01-01",
        start_time: "11:30",
        confirmation: "4F7C2A",
        url: "https://www.amtrak.example/trip",
      },
    ],
    [
      "bus",
      {
        category: "travel",
        title: "Bus to Burlington",
        day: "2027-01-01",
        start_time: "09:00",
        end_time: "16:35",
        location: "625 8th Ave, New York, NY 10018",
        confirmation: "3184429901",
        phone: null,
        entry: "Bus ticket",
      },
    ],
    [
      "airbnb",
      {
        category: "lodging",
        title: "Cozy Cabin near Mountain Road",
        day: "2027-01-01",
        start_time: "16:00",
        end_day: "2027-01-04",
        end_time: "11:00",
        location: "77 Pine Hollow Lane, Stowe, VT 05672",
        confirmation: "HMXK4T92QZ",
        cancel_day: "2026-12-27",
        url: "https://www.airbnb.example/trips/9",
      },
    ],
    [
      "booking",
      {
        category: "lodging",
        title: "The Snowline Inn",
        day: "2027-01-01",
        start_time: "15:00",
        end_day: "2027-01-04",
        end_time: "10:30",
        location: "45 Depot Street, Stowe, VT 05672",
        confirmation: "4471.902.338",
        phone: "+1 802 555 0142",
      },
    ],
    [
      "hotel",
      {
        category: "lodging",
        title: "Courtyard Burlington Harbor",
        day: "2027-01-01",
        start_time: "15:00",
        end_day: "2027-01-04",
        end_time: "11:00",
        location: "25 Cherry Street, Burlington, Vermont 05401",
        confirmation: "81234567",
        url: "https://www.marriott.example/r",
      },
    ],
    [
      "openTable",
      {
        category: "food",
        title: "Dinner at Harrison's Restaurant",
        day: "2027-01-02",
        start_time: "19:30",
        location: "25 Main Street, Stowe, VT 05672",
        confirmation: "2110459873",
        phone: "(802) 555-0177",
        url: "https://www.opentable.example/b/1",
        notes: "Table for 2",
      },
    ],
    [
      "tock",
      {
        category: "food",
        title: "Dinner at Hen of the Wood",
        day: "2027-01-03",
        start_time: "18:15",
        location: "14 South Main Street, Waterbury, VT 05676",
        confirmation: "TOCK-R-9KX2M4",
        notes: "Table for 2",
      },
    ],
    [
      "viator",
      {
        category: "activity",
        title: "Sleigh Ride with Hot Cocoa",
        day: "2027-01-02",
        start_time: "14:00",
        location: "Trailside Stables, 890 Meadow Road, Stowe, VT 05672",
        confirmation: "BR-1183492207",
        phone: "+1 802 555 0163",
        url: "https://www.viator.example/m/1",
        cancel_day: "2027-01-01",
      },
    ],
    [
      "getYourGuide",
      {
        category: "activity",
        title: "Ben & Jerry's Factory Tour and Tasting",
        day: "2027-01-02",
        start_time: "10:30",
        location: "1281 Waterbury-Stowe Rd, Waterbury, VT 05676",
        confirmation: "GYG48R3TWX9A",
      },
    ],
    [
      "fareHarbor",
      {
        category: "activity",
        title: "1-Hour Guided Snowmobile Tour",
        day: "2027-01-03",
        start_time: "09:00",
        end_time: "10:00",
        location:
          "Green Peak Snowmobile Tours, 5781 Mountain Road, Stowe, Vermont 05672",
        confirmation: "214450987",
        phone: "(802) 555-0199",
      },
    ],
    [
      "ticketmaster",
      {
        category: "activity",
        title: "Winter Lights Concert",
        day: "2027-01-02",
        start_time: "20:00",
        location: "Flynn Center for the Performing Arts, Burlington, Vermont",
        confirmation: "21-40551/NY3",
        entry: "Ticket",
        url: "https://www.ticketmaster.example/o/1",
      },
    ],
    [
      "eventbrite",
      {
        category: "activity",
        title: "First Night Fireworks",
        day: "2027-01-01",
        start_time: "18:00",
        end_time: "21:00",
        location: "Waterfront Park, 20 Lake Street, Burlington, VT 05401",
        confirmation: "9318820447",
        entry: "Ticket",
      },
    ],
    [
      "lift",
      {
        category: "activity",
        title: "Ski at Stowe Mountain Resort",
        day: "2027-01-02",
        location: "7416 Mountain Road, Stowe, VT 05672",
        confirmation: "4410298",
        entry: "1-Day Adult Lift Ticket",
        entry_ready: true,
      },
    ],
    [
      "museum",
      {
        category: "activity",
        title: "Winter Lights at Shelburne Museum",
        day: "2027-01-03",
        start_time: "17:00",
        location: "6000 Shelburne Road, Shelburne, VT 05482",
        confirmation: "7739120",
        entry: "Ticket",
      },
    ],
    [
      "spa",
      {
        category: "activity",
        title: "Deep Tissue Massage",
        day: "2027-01-03",
        start_time: "11:00",
        location: "Fieldstone Lodge, 1200 Mountain Road, Stowe, VT 05672",
        confirmation: "55120",
        phone: "(802) 555-0142",
        entry: null,
      },
    ],
    [
      "vrbo",
      {
        category: "lodging",
        title: "Mountain View Chalet with Hot Tub",
        day: "2027-01-01",
        start_time: "16:00",
        end_day: "2027-01-04",
        end_time: "10:00",
        location: "310 Ridge Road, Stowe, VT 05672",
        confirmation: "HA-7QK2ZP",
      },
    ],
    [
      "expedia",
      {
        category: "lodging",
        title: "Trailhead Inn",
        day: "2027-01-01",
        end_day: "2027-01-04",
        location: "88 Depot Street, Stowe, VT 05672",
      },
    ],
    [
      "axs",
      {
        category: "activity",
        title: "Grace Potter",
        day: "2027-01-02",
        start_time: "20:00",
        confirmation: "88213-GRM41",
        entry: "Ticket",
      },
    ],
    [
      "lesson",
      {
        category: "activity",
        title: "Ski School",
        day: "2027-01-02",
        start_time: "09:30",
        end_time: "12:00",
        confirmation: "60118842",
      },
    ],
  ])("%s", (name, plan) => {
    const plans = read(name);
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject(plan);
  });

  it("reads each flight on its own day, not on the day of the receipt", () => {
    expect(read("united")).toMatchObject([
      {
        title: "Flight to BTV",
        day: "2027-01-01",
        start_time: "10:15",
        end_time: "11:38",
        location: "EWR airport",
        confirmation: "KM4T7Q",
        url: "https://www.united.example/trip?c=1",
      },
      {
        title: "Flight to EWR",
        day: "2027-01-04",
        start_time: "18:05",
        end_time: "19:40",
        location: "BTV airport",
      },
    ]);
  });

  it("does not take the first flight of a trip for flight number 1", () => {
    expect(read("southwest")).toMatchObject([
      {
        title: "Flight to BTV",
        day: "2027-01-01",
        start_time: "09:20",
        end_time: "10:55",
        location: "BWI airport",
        confirmation: "2XK9QP",
        notes: "Southwest 2214 · BWI to BTV",
      },
      {
        title: "Flight to BWI",
        day: "2027-01-04",
        start_time: "16:10",
        end_time: "17:50",
        location: "BTV airport",
        notes: "Southwest 1187 · BTV to BWI",
      },
    ]);
  });

  it("reads flights whose number comes after their times", () => {
    expect(read("jetBlue")).toMatchObject([
      {
        title: "Flight to BTV",
        day: "2027-01-01",
        start_time: "10:05",
        end_time: "11:29",
        location: "JFK airport",
        confirmation: "ZXCVBN",
        notes: "JetBlue 174 · JFK to BTV",
      },
      {
        title: "Flight to JFK",
        day: "2027-01-04",
        start_time: "18:45",
        end_time: "20:12",
        location: "BTV airport",
        notes: "JetBlue 475 · BTV to JFK",
      },
    ]);
  });

  it("reads both ways of a bus trip, and a number set in groups", () => {
    expect(read("flixBus")).toMatchObject([
      {
        title: "Bus to Burlington",
        day: "2027-01-01",
        start_time: "08:15",
        end_time: "14:55",
        confirmation: "3184220117",
      },
      {
        title: "Bus to New York Midtown",
        day: "2027-01-04",
        start_time: "15:30",
        end_time: "22:20",
        confirmation: "3184220117",
      },
    ]);
  });

  it("finds a rental car's place apart from its time", () => {
    const place = "Burlington International Airport";
    expect(read("hertz")).toMatchObject([
      {
        title: "Pick up the rental car",
        day: "2027-01-01",
        start_time: "11:30",
        location: `${place}, 1200 Airport Drive, South Burlington, VT 05403`,
        notes: "Midsize SUV (Toyota RAV4 or similar)",
      },
      {
        title: "Return the rental car",
        day: "2027-01-04",
        start_time: "16:00",
        location: place,
      },
    ]);
  });

  it("makes two plans of a rental car: picking it up and returning it", () => {
    expect(read("car")).toMatchObject([
      {
        category: "travel",
        title: "Pick up the rental car",
        day: "2027-01-01",
        start_time: "12:00",
        location:
          "Burlington International Airport, 1200 Airport Drive, South Burlington, VT 05403",
        confirmation: "1744209385",
        phone: "(802) 555-0121",
        notes: "Midsize SUV",
      },
      {
        category: "travel",
        title: "Return the rental car",
        day: "2027-01-04",
        start_time: "15:00",
        location: "Burlington International Airport",
        confirmation: "1744209385",
      },
    ]);
  });
});
