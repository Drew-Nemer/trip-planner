import { describe, expect, it } from "vitest";
import { money, openedFacts } from "./opened-facts";
import { plan } from "./plan.fixture";

const NOW = { today: "2026-12-28", minutes: 9 * 60 };
const facts = (made: Parameters<typeof plan>[0], who: string[] = []) =>
  openedFacts(plan(made), who, NOW);
const lines = (made: Parameters<typeof plan>[0], who: string[] = []) =>
  facts(made, who).map(({ kind, text }) => `${kind}: ${text}`);

describe("openedFacts", () => {
  it("says nothing where nothing is known", () => {
    expect(lines({})).toEqual([]);
  });

  it("gives each thing its own line, in the order they are asked for", () => {
    expect(
      lines(
        {
          notes: "Room 512 · Ask for a late checkout",
          entry: "Photo ID and the card you paid with",
        },
        ["Maya", "Alex"],
      ),
    ).toEqual([
      "spot: Room 512",
      "who: For Maya and Alex",
      "entry: Photo ID and the card you paid with",
      "note: Ask for a late checkout",
    ]);
  });

  it("leaves out of the note what the line above has said", () => {
    expect(lines({ notes: "Coach 5, seats 12A and 12B" })).toEqual([
      "spot: Coach 5, Seats 12A and 12B",
    ]);
    expect(
      lines({ notes: "Seats 14A and 14B. Sit on the left for the river." }),
    ).toEqual([
      "spot: Seats 14A and 14B",
      "note: Sit on the left for the river.",
    ]);
  });

  it("keeps a note that only mentions a seat", () => {
    expect(lines({ notes: "Ask to swap seat 9 for the window" })).toEqual([
      "spot: Seat 9",
      "note: Ask to swap seat 9 for the window",
    ]);
  });

  it("doesn't say again how many it is for", () => {
    expect(lines({ notes: "Table for 2" })).toEqual([]);
    expect(lines({ notes: "Table for 2", entry: "Table for 2" })).toEqual([]);
    expect(lines({ notes: "Table for 2 by the window" })).toEqual([
      "note: By the window",
    ]);
    // Nothing else says it here.
    expect(lines({ entry: "Table for 2" })).toEqual(["entry: Table for 2"]);
  });

  it("keeps a note that says how long or when", () => {
    expect(lines({ notes: "Booked for 2 nights" })).toEqual([
      "note: Booked for 2 nights",
    ]);
    expect(lines({ notes: "Reservation for 7:30 under Miller" })).toEqual([
      "note: Reservation for 7:30 under Miller",
    ]);
  });

  it("speaks of cancelling only when there are three days or less left", () => {
    const until = (cancel_day: string, cancel_time: string | null = null) =>
      lines({ status: "booked", cancel_day, cancel_time });
    expect(until("2027-01-15", "16:00:00")).toEqual([]);
    expect(until("2026-12-30")).toEqual([
      "cancel: Free to cancel until Wed, Dec 30",
    ]);
    expect(until("2026-12-28", "16:00:00")).toEqual([
      "cancel: Free to cancel for 7 more hours",
    ]);
    expect(until("2026-12-27")).toEqual([]);
  });
});

describe("money", () => {
  it("writes cents only when there are any", () => {
    expect(money(1240)).toBe("$1,240");
    expect(money(84.5)).toBe("$84.50");
  });
});
