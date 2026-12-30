import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { ticketWords } from "./ticket-words";

const words = (fields: Partial<Activity>) =>
  ticketWords(
    {
      title: "Dinner at Doc Ponds",
      category: "food",
      status: "planned",
      day: "2027-01-02",
      entry: null,
      entry_ready: false,
      confirmation: null,
      phone: null,
      url: null,
      cancel_day: null,
      cancel_time: null,
      ...fields,
    } as Activity,
    false,
    null,
  );

describe("ticketWords", () => {
  it("has no ticket for a table that is not booked", () => {
    expect(words({})).toBeNull();
    expect(
      words({ phone: "(802) 555-0147", url: "https://example.com" }),
    ).toBeNull();
  });

  it("has one for what is booked, or needed to get in", () => {
    expect(words({ status: "booked" })?.title).toBe("Booked");
    expect(words({ confirmation: "ABC123" })?.title).toBe("Booked");
    expect(words({ entry: "Coach 5, seats 12A and 12B" })?.title).toBe(
      "Coach 5",
    );
  });
});
