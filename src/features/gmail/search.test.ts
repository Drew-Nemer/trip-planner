import { describe, expect, it, vi } from "vitest";
import type { ReadPlan } from "@/features/confirmations/read";

vi.mock("server-only", () => ({}));

const { bookingQuery, plansToOffer, textsOf } = await import("./search");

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
