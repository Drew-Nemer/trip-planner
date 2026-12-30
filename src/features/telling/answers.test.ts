import { describe, expect, it } from "vitest";
import { MON } from "@/features/itinerary/test-plans";
import { EACH_PERSON } from "@/features/spaces/by-person";
import type { PlanTiming } from "@/features/travel/timing";
import { withAnswers } from "./answers";
import { readTold } from "./by-rules";
import type { Facts } from "./facts";
import { dressed, facts, look, PLANS, SAM, SUITCASE, thing } from "./test-trip";
import { workOut } from "./work-out";

const [lodge, docPonds] = PLANS;
/** So many plans like this one, a day apart from March 5 on. */
const everyDay = (plan: (typeof PLANS)[number], titles: string[]) =>
  titles.map((title, at) => ({
    ...plan,
    id: title,
    title,
    day: `2027-03-${String(5 + at).padStart(2, "0")}`,
    end_day: plan.end_day && `2027-03-${String(6 + at).padStart(2, "0")}`,
  }));
const TIMES = new Map([
  [docPonds.id, { leaveBy: "17:35", getReadyBy: "16:35" } as PlanTiming],
]);

async function ask(question: string, more: Partial<Facts> = {}) {
  const trip = facts(more);
  const told = workOut(readTold(question, trip.around), trip);
  const { heard, rest } = await withAnswers(told, trip, {
    times: async () => TIMES,
    between: async () => null,
    toBook: async () => trip.plans.filter(({ status }) => status !== "booked"),
  });
  expect(heard).toEqual([]);
  expect(rest).toHaveLength(1);
  return rest[0];
}

const ANSWERS: [question: string, answer: string][] = [
  [
    "What's left to pack?",
    "Still to pack: Black boots, Snow boots, Red dress, Umbrella, and Toothpaste.",
  ],
  [
    "What did I forget?",
    "Still to pack: Black boots, Snow boots, Red dress, Umbrella, and Toothpaste.",
  ],
  ["Did I pack the swimsuit?", "Swimsuit: packed."],
  ["Is the umbrella packed?", "Umbrella: not packed yet."],
  ["Did I pack the snorkel mask?", "Snorkel mask isn’t on the list."],
  ["When is the ski lesson?", "Ski lesson: Sat, Mar 6, 9 AM to 11 AM."],
  ["Where is the ski lesson?", "Ski lesson: Pine Mountain, 1 Summit Road"],
  ["Where is the spa?", "Spa: no place yet."],
  ["Is Doc Ponds booked?", "Dinner at Doc Ponds: booked."],
  [
    "Where are we staying?",
    "Pine Lodge: Fri, Mar 5, 3 PM to Mon, Mar 8, 11 AM. Main Street.",
  ],
  ["When do we check in?", "Check in at Pine Lodge: Fri, Mar 5, 3 PM."],
  [
    "What is left to book?",
    "Not booked yet: Skating, Dinner, Spa, and Ski lesson.",
  ],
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

  it("says whose look it is, for the plan that was asked about", async () => {
    const [, , skating, dinner] = PLANS;
    const both = [skating, dinner];
    const looks = [
      look("Hers", both, [[thing("Red dress")]]),
      look("His", both, [[thing("Blue suit")]], { person_id: SAM.id }),
    ];
    const { why } = await ask("What are we wearing to dinner Saturday?", {
      looks,
    });
    expect(why).toBe("Dinner, Ann: Red dress.\nDinner, Sam Lee: Blue suit.");
  });

  it("names what comes next, from the clock", async () => {
    const [, , , , spa] = PLANS;
    const now = { today: spa.day, minutes: 9 * 60 + 30 };
    const { why } = await ask("What's next?", { now });
    expect(why).toContain("Spa");
  });

  it("takes a confirmation number for a booking, as Bookings does", async () => {
    const [, , , , spa] = PLANS;
    const asked = async (fields: Partial<typeof spa>) =>
      (await ask("Is the spa booked?", { plans: [{ ...spa, ...fields }] })).why;
    expect(await asked({ confirmation: "SP-1" })).toBe("Spa: booked.");
    expect(await asked({ confirmation: " " })).toBe("Spa: not booked yet.");
    expect(await asked({ status: "idea" })).toBe(
      "Spa: not booked, it is only an idea so far.",
    );
  });

  it("has the check-out among a day's plans", async () => {
    const all = await ask("What are we doing on Monday?");
    expect(all.why).toBe("Monday, Mar 8\n11 AM Check out of Pine Lodge");
    const brunch = { ...docPonds, id: "brunch", title: "Brunch", day: MON };
    const late = { ...brunch, id: "late", title: "Late lunch" };
    const { why } = await ask("What's on Monday?", {
      plans: [
        { ...late, start_time: "14:00" },
        lodge,
        { ...brunch, start_time: "09:30" },
      ],
    });
    expect(why).toBe(
      "Monday, Mar 8\n9:30 AM Brunch\n11 AM Check out of Pine Lodge\n2 PM Late lunch",
    );
  });

  it("has a check-out in its part of the day, in the morning without an hour", async () => {
    const plans = [{ ...lodge, end_time: null }];
    const morning = await ask("What are we doing Monday morning?", { plans });
    expect(morning.why).toBe("Monday, Mar 8\nCheck out of Pine Lodge");
    const later = await ask("What are we doing Monday afternoon?", { plans });
    expect(later.why).toMatch(/^Nothing is planned for Monday, Mar 8/);
  });

  it("checks nobody out of a place that is only an idea", async () => {
    const plans = [{ ...lodge, status: "idea" as const }];
    const { why } = await ask("What are we doing on Monday?", { plans });
    expect(why).toBe("Nothing is planned for Monday, Mar 8.");
    const now = { today: MON, minutes: 9 * 60 };
    const next = await ask("What's next?", { plans, now });
    expect(next.why).toBe("Nothing more is planned.");
  });

  it("names the check-out as what comes next, until its hour", async () => {
    const at = (minutes: number) =>
      ask("What's next?", { now: { today: MON, minutes } });
    expect((await at(9 * 60)).why).toBe(
      "Check out of Pine Lodge: Mon, Mar 8, 11 AM.",
    );
    expect((await at(11 * 60 + 1)).why).toBe("Nothing more is planned.");
  });

  it("has nobody check out who left on the early train", async () => {
    const train = {
      ...docPonds,
      id: "train",
      title: "Train to the city",
      category: "travel" as const,
      day: MON,
      start_time: "08:00",
      end_time: "12:00",
    };
    const now = { today: MON, minutes: 9 * 60 };
    const { why } = await ask("What's next?", { plans: [lodge, train], now });
    expect(why).toBe("Nothing more is planned.");
  });

  it("has a plan without an hour where it stands in the day", async () => {
    const [, , , dinner] = PLANS;
    const shops = {
      ...dinner,
      id: "shops",
      title: "Browse the shops",
      category: "activity" as const,
      start_time: null,
      end_time: null,
      place_at: 15 * 60,
    };
    const plans = [dinner, shops];
    const { why } = await ask("What's on Saturday?", { plans });
    expect(why).toBe("Saturday, Mar 6\nBrowse the shops\n7 PM Dinner");
    const next = await ask("What's next?", { plans });
    expect(next.why).toBe("Browse the shops: Sat, Mar 6, afternoon.");
  });

  it("passes over a maybe for what comes next", async () => {
    const [, , , , spa, lesson] = PLANS;
    const plans = [{ ...lesson, status: "idea" as const }, spa];
    const { why } = await ask("What's next?", { plans });
    expect(why).toBe("Spa: Sat, Mar 6, 10 AM to 12 PM.");
  });

  it("names every stay to check out of", async () => {
    const names = ["Inn", "Cabin", "Barn", "Loft", "Tent", "Yurt", "Cottage"];
    const { why } = await ask("When is check-out?", {
      plans: everyDay(lodge, names),
    });
    expect(why?.split("\n")).toHaveLength(7);
    expect(why).toContain("Check out of Cottage: Fri, Mar 12");
  });

  it("says how many more there are", async () => {
    const plans = everyDay(
      docPonds,
      [1, 2, 3, 4, 5, 6, 7, 8].map((number) => `Dinner ${number}`),
    );
    const { why } = await ask("When is dinner?", { plans });
    expect(why).toMatch(/^Dinner 1: [\s\S]*\nDinner 5: [^\n]*\nAnd 3 more\.$/);
    const six = await ask("When is dinner?", { plans: plans.slice(0, 6) });
    expect(six.why).toMatch(/\nDinner 6: [^\n]*$/);
  });

  it("begins with what is still to come", async () => {
    const plans = everyDay(
      docPonds,
      [1, 2, 3, 4, 5, 6, 7, 8].map((number) => `Dinner ${number}`),
    );
    const now = { today: "2027-03-07", minutes: 12 * 60 };
    const { why } = await ask("When is dinner?", { plans, now });
    expect(why).toMatch(/^Dinner 3: [\s\S]*\nDinner 7: [^\n]*\nAnd 3 more\.$/);
  });

  it.each([
    "Should I bring a coat?",
    "What's the weather Saturday?",
    "Where should we eat Saturday?",
    "What time do we have to get up on Saturday?",
  ])("%s says that it has no answer", async (question) => {
    const one = await ask(question);
    expect(one.isSo).toBeFalsy();
    expect(one.why).toContain("no answer to that");
  });
});
