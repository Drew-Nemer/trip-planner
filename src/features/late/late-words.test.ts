import { describe, expect, it } from "vitest";
import type { LateMove, LateTrouble } from "./late";
import {
  doWords,
  movedWords,
  skipWords,
  tightWords,
  troubleWords,
} from "./late-words";

const slot = (start_time: string, end_time: string | null = null) => ({
  day: "2027-03-06",
  start_time,
  end_time,
  leave_at: null,
});
const move = (id: string, from: string, to: string): LateMove => ({
  id,
  title: id,
  from: slot(from),
  to: slot(to),
});
const trouble = (why: LateTrouble["why"]): LateTrouble => ({
  why,
  id: "x",
  title: "Juniper",
  at: "19:00",
  arrive: "19:20",
  goers: null,
  phone: null,
});

describe("saying what running late does", () => {
  it("names the time and when they would get there", () => {
    expect(troubleWords(trouble("booked"))).toBe(
      "Juniper is booked for 7 PM. You’d be there at 7:20 PM.",
    );
    expect(troubleWords(trouble("booked"), ["Theo"])).toBe(
      "Juniper is booked for 7 PM. Theo would be there at 7:20 PM.",
    );
    expect(troubleWords(trouble("ride"))).toBe(
      "The ride to Juniper leaves at 7 PM. You’d be there at 7:20 PM.",
    );
  });

  it("says what leaving a plan out is good for", () => {
    const walk = {
      id: "x",
      title: "Walk",
      makes: { title: "Museum", at: "10:30" },
    };
    expect(skipWords(walk)).toBe(
      "Leave out Walk, and you’re on time for Museum at 10:30 AM.",
    );
    expect(skipWords({ ...walk, makes: null })).toBe(
      "There’s no time for Walk before that.",
    );
    const lunch = move("Lunch", "12:30:00", "12:45");
    expect(doWords([], walk)).toBe("Leave it out");
    expect(doWords([lunch], walk)).toBe("Do that");
    expect(doWords([lunch], null)).toBe("Move it");
  });

  it("says how much is left to spare", () => {
    const flight = { id: "x", title: "Flight home" };
    expect(tightWords({ ...flight, left: 90 })).toBe(
      "Flight home still works, with 1 hr 30 min to spare.",
    );
    expect(tightWords({ ...flight, left: 0 })).toBe(
      "Flight home still works, with nothing to spare.",
    );
  });

  it("says what moved, and what somebody else had changed meanwhile", () => {
    const moves = [
      move("Lunch", "12:30:00", "12:45"),
      move("Shops", "14:00:00", "14:15"),
    ];
    expect(movedWords(moves, ["Lunch", "Shops"])).toBe("2 plans moved.");
    expect(movedWords(moves.slice(0, 1), ["Lunch"])).toBe(
      "Lunch is now 12:45 PM.",
    );
    expect(movedWords(moves, ["Lunch"])).toBe(
      "Lunch is now 12:45 PM. Shops had changed, so it stayed.",
    );
    expect(movedWords(moves, [])).toBe(
      "These plans have changed since. Here is how they are now.",
    );
  });
});
