import { describe, expect, it } from "vitest";
import { openedFacts } from "./opened-facts";
import { plan } from "./plan.fixture";

const lines = (made: Parameters<typeof plan>[0], who: string[] = []) =>
  openedFacts(plan(made), who).map(({ kind, text }) => `${kind}: ${text}`);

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
          cost: 612,
        },
        ["Maya", "Alex"],
      ),
    ).toEqual([
      "who: Maya and Alex",
      "spot: Room 512",
      "entry: Photo ID and the card you paid with",
      "note: Ask for a late checkout",
      "cost: $612",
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

  it("falls back on how many it is for", () => {
    expect(lines({ notes: "Table for 2 by the window" })).toEqual([
      "who: For 2",
      "note: Table for 2 by the window",
    ]);
  });

  it("writes cents only when there are any", () => {
    expect(lines({ cost: 1240 })).toEqual(["cost: $1,240"]);
    expect(lines({ cost: 84.5 })).toEqual(["cost: $84.50"]);
  });
});
