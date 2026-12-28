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
  ...over,
});

describe("bookingQuery", () => {
  it("only asks for likely booking emails, never the whole mailbox", () => {
    const query = bookingQuery();
    expect(query).toContain("newer_than:1y");
    expect(query).toContain("-category:promotions");
    expect(query).toMatch(/\{from:\(.*amtrak\.com.*\) subject:\(.*\)\}/);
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
      "OpenTable\nYour table at Hen of the Wood\nParty of 2 at 7:00 PM",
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
      [{ confirmation: "ABC123", day: "2027-01-02", category: "food" }],
    );
    expect(fresh.map((found) => found.confirmation)).toEqual(["XYZ789"]);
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
});
