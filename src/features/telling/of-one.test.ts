import { describe, expect, it } from "vitest";
import { SUN } from "@/features/itinerary/test-plans";
import type { Activity } from "@/lib/database.types";
import { readTold } from "./by-rules";
import type { Meaning } from "./meant";
import { readOfOne } from "./of-one";
import type { Step } from "./steps";
import { facts, PLANS } from "./test-trip";
import { workOut } from "./work-out";

const called = (title: string) =>
  PLANS.find((plan) => plan.title.startsWith(title)) as Activity;
const lesson = called("Ski lesson");
const booked = called("Dinner at Doc Ponds");

const about = (plan: Activity) => facts({ about: plan });

/** What a step does, in few words. */
function short(step: Step): string {
  if (step.do === "change") {
    const set = Object.entries(step.change)
      .filter(([, value]) => value !== null)
      .map(([key, value]) => `${key} ${value}`);
    return `${step.was.title}: ${set.join(", ") || "no time"}`;
  }
  if (step.do === "drop") return `off ${step.plan.title}`;
  if (step.do === "plan") return `new ${step.draft.title}`;
  return step.do === "place" ? `to ${step.bag.name}` : step.do;
}

const shown = (
  { heard, rest }: ReturnType<typeof workOut>,
  or = " or ",
): string[] => [
  ...heard.map(({ may }) => may.map(short).join(or)),
  ...rest.map(({ why }) => `(${why ?? "not clear"})`),
];

/** What the rules make of it by themselves, with no model asked. */
function told(words: string, plan = lesson): string[] | null {
  const all = about(plan);
  const read = readOfOne(words, all);
  return read && shown(workOut(read, all));
}

/** What comes of an answer the model could give. */
const meant = (plan: Activity, ...all: Meaning[]) =>
  shown(
    workOut(
      all.map((one) => ({ said: "what she said", may: [one] })),
      about(plan),
    ),
  );

describe("what is said of the plan she picked", () => {
  it.each([
    ["10", "start_time 10:00"],
    ["at 10", "start_time 10:00"],
    ["10 instead", "start_time 10:00"],
    ["10 instead of 9", "start_time 10:00"],
    ["make it 10", "start_time 10:00"],
    ["it's at 10 now", "start_time 10:00"],
    ["it starts at 10", "start_time 10:00"],
    ["starts at ten", "start_time 10:00"],
    ["it got moved to 10", "start_time 10:00"],
    ["change the time to 10", "start_time 10:00"],
    ["the time is 10", "start_time 10:00"],
    ["can you move it to 10?", "start_time 10:00"],
    ["an hour later", "start_time 10:00"],
    ["push it back an hour", "start_time 10:00"],
    ["move it up an hour", "start_time 08:00"],
    ["half an hour earlier", "start_time 08:30"],
    ["Sunday", "day SUN"],
    ["it's Sunday", "day SUN"],
    ["it's on Sunday, not Saturday", "day SUN"],
    ["moved to Sunday", "day SUN"],
    ["Sunday at 10", "day SUN, start_time 10:00"],
    ["Sunday, at 10", "day SUN, start_time 10:00"],
    ["until 12", "end_time 12:00"],
    ["it ends at 12", "end_time 12:00"],
    ["10 and it's booked", "start_time 10:00, status booked"],
    ["we booked it for 10", "start_time 10:00, status booked"],
    ["it's booked", "status booked"],
    ["call it Snow school", "title Snow school"],
    ["any time", "no time"],
  ])("%s", (words, change) => {
    expect(told(words)).toEqual([`Ski lesson: ${change.replace("SUN", SUN)}`]);
  });

  it("gives it a part of the day", () => {
    const [change] = told("in the afternoon") ?? [];
    expect(change).toBe("Ski lesson: place_at 900");
  });

  it.each([
    "cancel it",
    "cancel",
    "take it off",
    "we're not going",
    "it's off",
  ])("takes it off the plan: %s", (words) => {
    expect(told(words)).toEqual(["off Ski lesson"]);
  });

  it("says so when nothing is new", () => {
    expect(told("it's at 9")).toEqual(["(It says so already.)"]);
    expect(told("it's booked", booked)).toEqual(["(It says so already.)"]);
  });

  it("leaves to the model what takes more than rules", () => {
    for (const words of [
      "at the Red Fox",
      "Sunday and Monday",
      "10 or 11",
      "bring the skis",
      "what time is it",
      "10 and lunch after that",
    ]) {
      expect(told(words), words).toBeNull();
    }
  });
});

describe("what the model makes of it", () => {
  it("is about that plan, whichever dinners there are", () => {
    expect(meant(booked, { do: "change", what: "Dinner", to: "8" })).toEqual([
      "Dinner at Doc Ponds: start_time 20:00",
    ]);
    expect(meant(booked, { do: "drop", what: "the dinner" })).toEqual([
      "off Dinner at Doc Ponds",
    ]);
    expect(meant(lesson, { do: "change", what: "time", to: "10" })).toEqual([
      "Ski lesson: start_time 10:00",
    ]);
  });

  it("puts two changes in one row", () => {
    expect(
      meant(
        lesson,
        { do: "change", what: "Ski lesson", to: "10" },
        { do: "pack", things: "ski socks" },
        { do: "book", what: "Ski lesson" },
      ),
    ).toEqual(["Ski lesson: start_time 10:00, status booked", "pack"]);
  });

  it("still changes another plan that is named", () => {
    expect(meant(lesson, { do: "change", what: "Spa", to: "3" })).toEqual([
      "Spa: start_time 15:00",
    ]);
    expect(
      meant(booked, { do: "change", what: "Saturday's dinner", to: "8" })[0],
    ).toMatch(/^Dinner: /);
  });

  it("takes a line with its name for that plan", () => {
    expect(meant(lesson, { do: "plan", line: "Ski lesson 10 AM" })).toEqual([
      "Ski lesson: start_time 10:00",
    ]);
    expect(
      meant(lesson, { do: "plan", line: "Ski lesson at Pine Mountain base" }),
    ).toEqual(["Ski lesson: title Ski lesson at Pine Mountain base"]);
    expect(
      meant(lesson, {
        do: "plan",
        line: "Ski lesson",
        note: "Meet at the gate",
      }),
    ).toEqual(["Ski lesson: notes Meet at the gate"]);
  });

  it("asks when a name has nothing of it", () => {
    const [asked] = meant(lesson, { do: "plan", line: "Lunch 1 PM" });
    expect(asked).toMatch(/^Ski lesson: .*title Lunch.* or new Lunch$/);
  });

  it("does not take a plan off for a thing that stays home", () => {
    const [row] = meant(lesson, { do: "drop", what: "umbrella" });
    expect(row).toBe("leave");
  });

  it("leaves other words to the rules when there is no model", () => {
    const all = about(lesson);
    const [row] = shown(workOut(readTold("move it to 10", all.around), all));
    expect(row).toBe("Ski lesson: start_time 10:00");
  });
});
