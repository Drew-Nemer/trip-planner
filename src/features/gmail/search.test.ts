import { describe, expect, it, vi } from "vitest";
import type { ReadPlan } from "@/features/confirmations/read";

vi.mock("server-only", () => ({}));

const { bookingQuery, plansToOffer, readAll, textsOf } = await import(
  "./search"
);

const b64 = (text: string) => Buffer.from(text).toString("base64url");
const around = { from: "2027-01-01", to: "2027-01-04" };
const plan = (over: Partial<ReadPlan>): ReadPlan => ({
  title: "Dinner",
  category: "food",
  day: "2027-01-02",
  start_time: "19:00",
  end_time: null,
  end_day: null,
  location: null,
  confirmation: null,
  phone: null,
  url: null,
  entry: null,
  entry_ready: false,
  notes: null,
  cancel_day: null,
  cancel_time: null,
  ...over,
});

describe("bookingQuery", () => {
  it("only asks for likely booking emails, never the whole mailbox", () => {
    const query = bookingQuery();
    expect(query).toContain("newer_than:1y");
    expect(query).toContain("-category:promotions");
    // What Gmail itself files as a booking, or a known sender's email whose
    // subject says so. A subject alone opens too much other mail.
    expect(query).toMatch(
      /\{category:reservations \(from:\(.*amtrak\.com.*\) subject:\(.*\)\)\}$/,
    );
  });
});

describe("textsOf", () => {
  it("gives the plain body first, under the sender and the subject", () => {
    const texts = textsOf({
      mimeType: "multipart/alternative",
      headers: [
        { name: "From", value: "OpenTable <no-reply@opentable.com>" },
        { name: "Subject", value: "Your table at Hen of the Wood" },
      ],
      parts: [
        {
          mimeType: "text/plain",
          body: { data: b64("Party of 2 at 7:00 PM") },
        },
        { mimeType: "text/html", body: { data: b64("<b>Party of 2</b>") } },
      ],
    });
    expect(texts).toHaveLength(2);
    expect(texts[0]).toBe(
      "OpenTable\nSubject: Your table at Hen of the Wood\nParty of 2 at 7:00 PM",
    );
    expect(texts[1]).toContain("<p>OpenTable</p>");
    expect(texts[1]).toContain("<b>Party of 2</b>");
  });

  it("finds a body nested inside an email with attachments", () => {
    const texts = textsOf({
      mimeType: "multipart/mixed",
      parts: [
        {
          mimeType: "multipart/alternative",
          parts: [{ mimeType: "text/html", body: { data: b64("<p>Hi</p>") } }],
        },
        { mimeType: "application/pdf", body: {} },
      ],
    });
    expect(texts).toEqual(["<p>Hi</p>"]);
  });

  it("reads a body written in an older character set", () => {
    const texts = textsOf({
      mimeType: "text/plain",
      headers: [
        { name: "Content-Type", value: 'text/plain; charset="iso-8859-1"' },
      ],
      body: {
        data: Buffer.from([0x43, 0x61, 0x66, 0xe9]).toString("base64url"),
      },
    });
    expect(texts).toEqual(["Café"]);
  });

  it("gives nothing for an email with no readable body", () => {
    expect(textsOf({ mimeType: "application/pdf", body: {} })).toEqual([]);
  });
});

describe("plansToOffer", () => {
  it("keeps only plans on the trip's days", () => {
    const { fresh } = plansToOffer(
      [
        plan({ title: "Before", day: "2026-12-31" }),
        plan({ title: "First day", day: "2027-01-01" }),
        plan({ title: "Last day", day: "2027-01-04" }),
        plan({ title: "After", day: "2027-01-05" }),
        plan({ title: "No day", day: null }),
      ],
      around,
      [],
    );
    expect(fresh.map((found) => found.title)).toEqual([
      "First day",
      "Last day",
    ]);
  });

  it("offers a booking once when two emails are about it", () => {
    const { fresh } = plansToOffer(
      [
        plan({ confirmation: "ABC123", title: "Dinner at Hen" }),
        plan({ confirmation: "ABC123", title: "Reminder: dinner at Hen" }),
      ],
      around,
      [],
    );
    expect(fresh).toHaveLength(1);
  });

  it("leaves out what is already on the plan, and counts it", () => {
    const { fresh, already } = plansToOffer(
      [
        plan({ confirmation: "ABC123" }),
        plan({ confirmation: "XYZ789", title: "Train", category: "travel" }),
      ],
      around,
      [plan({ confirmation: "ABC123", title: "Our dinner" })],
    );
    expect(fresh.map((found) => found.confirmation)).toEqual(["XYZ789"]);
    expect(already).toBe(1);
  });

  it("keeps both flights of a day under one number", () => {
    const flight = (title: string, start_time: string) =>
      plan({ title, start_time, category: "travel", confirmation: "QXRTKV" });
    const both = [
      flight("Flight to Boston", "08:00"),
      flight("Flight to Burlington", "11:00"),
    ];
    expect(plansToOffer(both, around, []).fresh).toHaveLength(2);
    // One of them is on the plan, under a name she gave it.
    const { fresh, already } = plansToOffer(both, around, [
      // The database writes its times with seconds.
      flight("To my sister's", "08:00:00"),
    ]);
    expect(fresh.map((found) => found.title)).toEqual(["Flight to Burlington"]);
    expect(already).toBe(1);
  });

  it("offers a flight once, as the newest email has it, when its time moved", () => {
    const flight = (start_time: string) =>
      plan({
        title: "Flight to Boston",
        start_time,
        category: "travel",
        confirmation: "QXRTKV",
      });
    const { fresh } = plansToOffer(
      [flight("09:15"), flight("08:00")],
      around,
      [],
    );
    expect(fresh.map((found) => found.start_time)).toEqual(["09:15"]);
  });

  it("offers a booking again when its time moved, under the name it has", () => {
    const { fresh, already } = plansToOffer(
      [plan({ confirmation: "ABC123", start_time: "19:30" })],
      around,
      [
        plan({
          confirmation: "ABC123",
          title: "Our dinner",
          start_time: "19:00:00",
        }),
      ],
    );
    expect(fresh).toMatchObject([
      { title: "Our dinner", start_time: "19:30", was: "19:00" },
    ]);
    expect(already).toBe(0);
  });

  it("goes by the newest email about a booking, not an older time", () => {
    const { fresh, already } = plansToOffer(
      [
        plan({ confirmation: "ABC123", start_time: "19:30" }),
        plan({ confirmation: "ABC123", start_time: "19:00" }),
      ],
      around,
      [plan({ confirmation: "ABC123", start_time: "19:30:00" })],
    );
    expect(fresh).toEqual([]);
    expect(already).toBe(1);
  });

  it("does not take the second flight of a day for the first one moved", () => {
    const flight = (start_time: string) =>
      plan({
        title: "Flight to Boston",
        start_time,
        category: "travel",
        confirmation: "QXRTKV",
      });
    const { fresh, already } = plansToOffer([flight("11:00")], around, [
      flight("08:00:00"),
      flight("11:00:00"),
    ]);
    expect(fresh).toEqual([]);
    expect(already).toBe(1);
  });

  it("puts what is found in the order it happens", () => {
    const { fresh } = plansToOffer(
      [
        plan({ title: "Dinner", day: "2027-01-02", start_time: "19:00" }),
        plan({ title: "Train", day: "2027-01-01", start_time: "08:15" }),
        plan({ title: "Lunch", day: "2027-01-02", start_time: "12:00" }),
      ],
      around,
      [],
    );
    expect(fresh.map((found) => found.title)).toEqual([
      "Train",
      "Lunch",
      "Dinner",
    ]);
  });
});

describe("readAll", () => {
  // Made-up emails, in the shapes confirmations come in.
  const letter = (
    from: string,
    subject: string,
    plain: string,
    html?: string,
  ) => ({
    mimeType: "multipart/alternative",
    headers: [
      { name: "From", value: from },
      { name: "Subject", value: subject },
    ],
    parts: [
      { mimeType: "text/plain", body: { data: b64(plain) } },
      ...(html ? [{ mimeType: "text/html", body: { data: b64(html) } }] : []),
    ],
  });
  const dinner = (when: string) =>
    [
      "Priya, your reservation is confirmed",
      "The Copper Kettle",
      `Table for 2 on ${when} at 7:30 PM`,
      "Confirmation #3310459871",
      "18 Maple Street, Stowe, VT 05672",
    ].join("\n");
  const button =
    '<p>The Copper Kettle</p><a href="https://tables.example/view?rid=7&amp;c=31">View reservation</a><a href="https://tables.example/cancel/7">Cancel</a>';

  it("brings the booking link along, from the formatted copy of the email", () => {
    const { plans } = readAll(
      [
        letter(
          "OpenTable <no-reply@opentable.com>",
          "Your table at The Copper Kettle",
          dinner("Saturday, January 2, 2027"),
          button,
        ),
      ],
      around,
    );
    expect(plans).toHaveLength(1);
    expect(plans[0].day).toBe("2027-01-02");
    expect(plans[0].url).toBe("https://tables.example/view?rid=7&c=31");
  });

  it("leaves the link empty when the email has none that says what it is", () => {
    const { plans } = readAll(
      [
        letter(
          "OpenTable <no-reply@opentable.com>",
          "Your table at The Copper Kettle",
          dinner("Saturday, January 2, 2027"),
          '<a href="https://tables.example/cancel/7">Cancel</a>',
        ),
      ],
      around,
    );
    expect(plans[0].url).toBeNull();
  });

  it("names an email from a booking sender that could not be read", () => {
    const { plans, unread } = readAll(
      [
        letter(
          "Amtrak <tickets@e.amtrak.com>",
          "Your eTicket is attached",
          "Thank you for riding with us. Your ticket is in the attached file.",
        ),
      ],
      around,
    );
    expect(plans).toEqual([]);
    expect(unread).toEqual([
      { sender: "Amtrak", subject: "Your eTicket is attached" },
    ]);
  });

  it("says nothing about other mail that only looked like a booking", () => {
    const { unread } = readAll(
      [
        letter(
          "Corner Shop <orders@shop.example>",
          "Order confirmation",
          "Thanks for your order. It ships soon.",
        ),
      ],
      around,
    );
    expect(unread).toEqual([]);
  });

  it("passes over a booking sender's other mail, such as asking for a review", () => {
    const { unread } = readAll(
      [
        letter(
          "OpenTable <no-reply@opentable.com>",
          "How was The Copper Kettle?",
          "Tell other diners what you thought.",
        ),
      ],
      around,
    );
    expect(unread).toEqual([]);
  });

  it("passes over a booking sender's newsletter, whatever words it uses", () => {
    const { unread } = readAll(
      [
        letter(
          "Travel Deals <deals@booking.com>",
          "Booking ideas for your winter",
          "Cosy cabins from $99. Unsubscribe any time.",
        ),
      ],
      around,
    );
    expect(unread).toEqual([]);
  });

  it("names a receipt with tickets from an airline", () => {
    const { unread } = readAll(
      [
        letter(
          "Delta Air Lines <DeltaAirLines@t.delta.com>",
          "Your Flight Receipt",
          "Your receipt is attached as a PDF.",
        ),
      ],
      around,
    );
    expect(unread).toEqual([
      { sender: "Delta Air Lines", subject: "Your Flight Receipt" },
    ]);
  });

  it("does not call a booking unread because it is for other days", () => {
    const { plans, unread } = readAll(
      [
        letter(
          "OpenTable <no-reply@opentable.com>",
          "Your table at The Copper Kettle",
          dinner("Saturday, April 18, 2026"),
        ),
      ],
      around,
    );
    expect(plans).toHaveLength(1);
    expect(unread).toEqual([]);
  });

  const marked = (over: object = {}) =>
    `<html><head><script type="application/ld+json">${JSON.stringify({
      "@context": "http://schema.org",
      "@type": "FoodEstablishmentReservation",
      reservationNumber: "50318",
      reservationStatus: "http://schema.org/ReservationConfirmed",
      reservationFor: {
        "@type": "FoodEstablishment",
        name: "The Copper Kettle",
      },
      startTime: "2027-01-02T19:30:00-05:00",
      partySize: 2,
      ...over,
    })}</script></head><body><p>The Copper Kettle, (802) 555-0142</p><a href="https://tables.example/view/7">View reservation</a></body></html>`;

  it("trusts what the email states for machines over its words", () => {
    const { plans } = readAll(
      [
        letter(
          "Tables Example <no-reply@tables.example>",
          "Your reservation is confirmed",
          "Hello Priya\nThis was sent on December 20, 2026 at 9:00 AM",
          marked(),
        ),
      ],
      around,
    );
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({
      title: "Dinner at The Copper Kettle",
      day: "2027-01-02",
      start_time: "19:30",
      confirmation: "50318",
      // The gaps are filled from the words and the buttons.
      phone: "(802) 555-0142",
      url: "https://tables.example/view/7",
    });
  });

  it("reads the formatted copy when the plain one says next to nothing", () => {
    const { plans } = readAll(
      [
        letter(
          "The Copper Kettle <hello@tables.example>",
          "Confirmation of your reservation at The Copper Kettle",
          "Confirmation of your reservation at The Copper Kettle",
          "<p>Date</p><p>Saturday, 2 January</p><p>Hour</p><p>7:30 PM</p><p>2 people</p>",
        ),
      ],
      around,
    );
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({ day: "2027-01-02", start_time: "19:30" });
  });

  it("settles a date without a year by when the email was sent", () => {
    const sent = (date: string) => {
      const email = letter(
        "OpenTable <no-reply@opentable.com>",
        "Your table at The Copper Kettle",
        dinner("Saturday, January 2"),
      );
      email.headers.push({ name: "Date", value: date });
      return readAll([email], around).plans[0].day;
    };
    expect(sent("Sun, 20 Dec 2026 09:12:30 -0500")).toBe("2027-01-02");
    expect(sent("Sat, 20 Dec 2025 09:12:30 -0500")).toBe("2026-01-02");
    expect(sent("not a date")).toBe("2027-01-02");
  });

  describe("cancelled bookings", () => {
    const booked = letter(
      "OpenTable <no-reply@opentable.com>",
      "Your table at The Copper Kettle",
      dinner("Saturday, January 2, 2027"),
    );

    it("does not offer one, or the older email that made it", () => {
      const cancelled = letter(
        "OpenTable <no-reply@opentable.com>",
        "Your reservation at The Copper Kettle has been cancelled",
        dinner("Saturday, January 2, 2027"),
      );
      expect(readAll([cancelled, booked], around)).toEqual({
        plans: [],
        unread: [],
      });
      // Booked again after it was cancelled: the newer email stands.
      expect(readAll([booked, cancelled], around).plans).toHaveLength(1);
    });

    it("knows one by its place, day and time when it has no number", () => {
      const table = (subject: string, hour: string) =>
        letter(
          "The Copper Kettle <hello@tables.example>",
          subject,
          `Saturday, 2 January 2027\nHour\n${hour}\n2 people`,
        );
      const { plans } = readAll(
        [
          table(
            "Confirmation of your reservation at The Copper Kettle",
            "7:30 PM",
          ),
          table(
            "Cancellation of your reservation at The Copper Kettle",
            "8:00 PM",
          ),
          table(
            "Confirmation of your reservation at The Copper Kettle",
            "8:00 PM",
          ),
        ],
        around,
      );
      expect(plans.map((found) => found.start_time)).toEqual(["19:30"]);
    });

    it("believes an email that says so only for machines", () => {
      const gone = letter(
        "Tables Example <no-reply@tables.example>",
        "About your reservation",
        "Saturday, January 2, 2027 at 7:30 PM",
        marked({
          reservationStatus: "http://schema.org/ReservationCancelled",
          reservationNumber: "3310459871",
        }),
      );
      expect(readAll([gone, booked], around).plans).toEqual([]);
    });

    it("takes a refund for a cancelled trip only when it says so", () => {
      const refund = (body: string) =>
        letter("Amtrak <etickets@amtrak.com>", "Amtrak: Refund Receipt", body);
      const ticket = letter(
        "Amtrak <etickets@amtrak.com>",
        "Amtrak: eTicket and Receipt for Your 01/01/2027 Trip",
        "Reservation Number - 4F7C2A\nTrain 56: NEW YORK (PENN STATION), NY - WATERBURY-STOWE, VT\nDepart 11:30 AM, Friday, January 1, 2027",
      );
      const number = "Reservation Number - 4F7C2A\nTotal Refunded $20.00";
      expect(
        readAll([refund(`${number}\nReservation Canceled`), ticket], around),
      ).toEqual({ plans: [], unread: [] });
      const kept = readAll([refund(number), ticket], around);
      expect(kept.plans).toHaveLength(1);
      expect(kept.unread).toEqual([]);
    });

    it("does not take a cancellation policy for a cancelled booking", () => {
      const strict = letter(
        "OpenTable <no-reply@opentable.com>",
        "Your table at The Copper Kettle: cancellation policy",
        `${dinner("Saturday, January 2, 2027")}\nIf your reservation is cancelled late, a fee applies.`,
      );
      expect(readAll([strict], around).plans).toHaveLength(1);
    });
  });
});
