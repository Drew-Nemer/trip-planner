import { describe, expect, it } from "vitest";
import { EACH_PERSON } from "@/features/spaces/by-person";
import type { PlanTiming } from "@/features/travel/timing";
import { withAnswers } from "./answers";
import { readTold } from "./by-rules";
import type { Facts } from "./facts";
import { dressed, facts, PLANS, SUITCASE, thing } from "./test-trip";
import { workOut } from "./work-out";

const [, docPonds] = PLANS;
const TIMES = new Map([
  [docPonds.id, { leaveBy: "17:35", getReadyBy: "16:35" } as PlanTiming],
]);

async function ask(question: string, more: Partial<Facts> = {}) {
  const trip = facts(more);
  const told = workOut(readTold(question, trip.around), trip);
  const { heard, rest } = await withAnswers(told, trip, async () => TIMES);
  expect(heard).toEqual([]);
  expect(rest).toHaveLength(1);
  return rest[0];
}

const ANSWERS: [question: string, answer: string][] = [
  [
    "What's left to pack?",
    "Still to pack: Black boots, Snow boots, Red dress, Umbrella, and Toothpaste.",
  ],
  ["Did I pack the swimsuit?", "Swimsuit: packed."],
  ["Is the umbrella packed?", "Umbrella: not packed yet."],
  ["Did I pack the snorkel mask?", "Snorkel mask isn’t on the list."],
  ["When is the ski lesson?", "Ski lesson: Sat, Mar 6, 9 AM to 11 AM."],
  ["Where is the ski lesson?", "Ski lesson: Pine Mountain, 1 Summit Road"],
  ["Where is the spa?", "Spa: no place yet."],
  ["Is Doc Ponds booked?", "Dinner at Doc Ponds: booked."],
  ["When is the massage?", "Nothing on your plan is called “massage”."],
  [
    "When do we leave for Doc Ponds?",
    "Leave at 5:35 PM for Dinner at Doc Ponds, Fri, Mar 5. Start getting ready at 4:35 PM.",
  ],
  [
    "When do we leave the hotel on Monday?",
    "Check out of Pine Lodge: Mon, Mar 8, 11 AM.",
  ],
  [
    "When do we leave on Friday?",
    "Leave at 5:35 PM for Dinner at Doc Ponds, Fri, Mar 5. Start getting ready at 4:35 PM.",
  ],
  [
    "When are we leaving Vermont?",
    "Check out of Pine Lodge: Mon, Mar 8, 11 AM.",
  ],
  ["When do we leave on Wednesday?", "Wednesday isn’t on this trip."],
];

describe("what the trip answers", () => {
  it.each(ANSWERS)("%s", async (question, answer) => {
    expect(await ask(question)).toMatchObject({ why: answer, isSo: true });
  });

  it("goes through a part of a day by the clock", async () => {
    const plans = PLANS.toSorted((a, b) =>
      (a.start_time ?? "").localeCompare(b.start_time ?? ""),
    );
    const { why } = await ask("What are we doing Saturday morning?", { plans });
    expect(why).toBe("Saturday, Mar 6\n9 AM Ski lesson\n10 AM Spa");
  });

  it("takes a drive for the time they leave", async () => {
    const drive = {
      ...docPonds,
      id: "drive",
      title: "Drive home",
      category: "travel" as const,
      day: "2027-03-08",
      start_time: "10:00",
      end_time: null,
    };
    const { why } = await ask("When do we leave the hotel on Monday?", {
      plans: [...PLANS, drive],
    });
    expect(why).toBe(
      "Drive home: Mon, Mar 8, 10 AM.\nCheck out of Pine Lodge: Mon, Mar 8, 11 AM.",
    );
  });

  it("says in which bag a thing is", async () => {
    const things = [thing("Umbrella", { packed: true, bag_id: SUITCASE.id })];
    const { why } = await ask("Where is my umbrella?", { things });
    expect(why).toBe("Umbrella: packed, in Blue suitcase.");
  });

  it("says when all is packed", async () => {
    const things = [thing("Umbrella", { packed: true })];
    const { why } = await ask("What's left to pack?", { things });
    expect(why).toBe("Everything on the list is packed.");
  });

  it("counts for everyone when nobody in particular is packing", async () => {
    const { why } = await ask("What's left to pack?", {
      me: null,
      who: EACH_PERSON,
    });
    expect(why).toContain("Wool hat");
  });

  it("tells what is worn", async () => {
    const { why } = await ask("What am I wearing to Doc Ponds?", dressed());
    expect(why).toBe("Dinner at Doc Ponds: Red dress and Black boots.");
  });

  it("names what comes next, from the clock", async () => {
    const [, , , , spa] = PLANS;
    const now = { today: spa.day, minutes: 9 * 60 + 30 };
    const { why } = await ask("What's next?", { now });
    expect(why).toContain("Spa");
  });

  it("leaves a question the trip can't answer unanswered", async () => {
    const one = await ask("Should I bring a coat?");
    expect(one.isSo).toBeFalsy();
    expect(one.why).toContain("nothing is saved");
  });
});
