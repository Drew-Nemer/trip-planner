import { describe, expect, it } from "vitest";
import { finding, type TripCheckKind } from "@/features/itinerary/finding";
import type { Activity } from "@/lib/database.types";
import { labelFor, partFor, problemOf, rowWords } from "./problems";

const dinner = { id: "dinner", title: "Dinner" } as Activity;
const skiing = { id: "skiing", title: "Skiing" } as Activity;
const found = (kind: TripCheckKind, plans = [skiing, dinner]) =>
  finding(kind, { day: "2027-01-02", plans, text: `${kind}.`, short: kind });

describe("problemOf", () => {
  it("takes the first finding that carries its mark on this plan", () => {
    const findings = [found("clash"), found("far", [dinner])];
    expect(problemOf(findings, "dinner")).toMatchObject({
      kind: "clash",
      words: "clash",
      key: "clash:2027-01-02:dinner:skiing",
    });
    expect(problemOf(findings, "skiing")).toBeNull();
  });

  it("leaves out what the plan says already and what is only good to know", () => {
    const findings = [
      found("entry", [dinner]),
      found("no-time", [dinner]),
      found("no-code", [dinner]),
      found("may-need-booking", [dinner]),
    ];
    expect(problemOf(findings, "dinner")).toBeNull();
  });
});

describe("where a problem is said and put right", () => {
  const problem = (kind: TripCheckKind) => {
    const it = problemOf([found(kind)], "dinner");
    if (!it) throw new Error(kind);
    return it;
  };

  it("keeps a booking still to make off the list", () => {
    expect(rowWords(problem("clash"))).toBe("clash");
    expect(rowWords(problem("not-booked"))).toBeNull();
    expect(rowWords(null)).toBeNull();
  });

  it("opens the part of the plan it is about", () => {
    expect(partFor(problem("clash"))).toBe("when");
    expect(partFor(problem("far"))).toBe("place");
    expect(partFor(problem("not-booked"))).toBe("booking");
  });

  it("names the plan on its button only when another one moves", () => {
    const slot = (start_time: string) => ({
      day: "2027-01-02",
      start_time,
      end_time: null,
      leave_at: null,
    });
    const moved = {
      ...problem("clash"),
      fix: {
        do: "times" as const,
        words: "Move Dinner to 6 PM",
        done: "Dinner is now at 6 PM",
        planId: "dinner",
        from: slot("17:00:00"),
        to: slot("18:00"),
      },
    };
    expect(labelFor(moved, "dinner")).toBe("Move to 6 PM");
    expect(labelFor(moved, "skiing")).toBe("Move Dinner to 6 PM");
    expect(labelFor(problem("clash"), "dinner")).toBe("Change the time");
  });
});
