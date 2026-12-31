/**
 * How a trip is really told to a phone: verb first, no commas, two or three
 * things in a breath. The lines are made up, the way of saying them is not.
 */
import { describe, expect, it } from "vitest";
import { readDraft } from "@/features/add-plan/draft";
import { whenWords } from "@/features/add-plan/words";
import { leavesDayOpen, readTold } from "./by-rules";
import { answered, asksDay, rowsOf, stepOf } from "./rows";
import { facts } from "./test-trip";
import { workOut } from "./work-out";

const [FRI, SAT, SUN] = ["2027-03-05", "2027-03-06", "2027-03-07"];
const around = { days: [FRI, SAT, SUN], near: FRI, today: null };
const WEEKDAY = new Map([
  [FRI, "Fri"],
  [SAT, "Sat"],
  [SUN, "Sun"],
]);

/** "Sat 9 AM Waffles (Get up at 9)", for each plan. */
const plans = (said: string) =>
  readTold(said, around).map(({ may: [one] }) => {
    if (one?.do !== "plan") return one?.do ?? "?";
    const near = one.near ?? around.near;
    const draft = readDraft(one.line, {}, { ...around, near });
    const { day, when, title, note } = draft;
    return [
      day && WEEKDAY.get(day),
      when && whenWords(when),
      title,
      note && `(${note})`,
    ]
      .filter(Boolean)
      .join(" ");
  });

describe("one line for one stretch of the day", () => {
  it.each([
    ["Do kayaking and swimming", ["Fri Kayaking", "Fri Swimming"]],
    [
      "Take the night bus from Toledo to Columbus and arrive at 6:15 AM",
      ["Fri Morning Night bus to Columbus (Arrives at 6:15 AM. From Toledo)"],
    ],
    [
      "Get changed and get ready for the opera",
      ["Fri Getting ready for the opera (Get changed)"],
    ],
    [
      "Go back to the hostel and get ready for the opera",
      ["Fri Back to the hostel", "Fri Getting ready for the opera"],
    ],
    [
      "Grab tacos at some food truck somewhere near the pier",
      ["Fri Tacos at some food truck (Somewhere near the pier)"],
    ],
    ["Head to the fountain take a few selfies", ["Fri Fountain", "Fri Photos"]],
    [
      "Walk the high bridge, taking photos along the way",
      ["Fri Walk the high bridge (Taking photos along the way)"],
    ],
    ["Saturday at 3 go kayaking", ["Sat 3 PM Kayaking"]],
    ["Reservation for brunch at 11:15", ["Fri 11:15 AM Brunch"]],
    [
      "Walk back to the parking lot by 9 PM",
      ["Fri 9 PM Back to the parking lot"],
    ],
    // One morning is one plan, with its steps.
    [
      "Wake up, get ready, get breakfast",
      ["Fri Morning Breakfast (Wake up, get ready)"],
    ],
    [
      "Wake up get ready and get breakfast at 8",
      ["Fri 8 AM Breakfast (Wake up, get ready)"],
    ],
    ["Pack up and check out by 11", ["Fri 11 AM Check out (Pack up)"]],
    [
      "Get back to the hotel by 5 change and go out for dinner at 7",
      ["Fri 5 PM Back to the hotel (Change)", "Fri 7 PM Dinner"],
    ],
    [
      "Take the train from Penn Station at 9:15 AM arriving in Lakeport at 1:30 PM",
      ["Fri 9:15 AM Train to Lakeport (From Penn Station)"],
    ],
    [
      "After skiing get hot chocolate at the base lodge",
      ["Fri Hot chocolate at the base lodge (After skiing)"],
    ],
    [
      "Afternoon free time then dinner",
      ["Fri Afternoon Afternoon free time", "Fri Dinner Dinner"],
    ],
    ["Go to the", []],
  ])("%s", (said, expected) => {
    expect(plans(said)).toEqual(expected);
  });
});

describe("a whole trip in one breath", () => {
  it.each([
    [
      "Breakfast at 9 ski at 10 lunch at 12:30 spa at 3 dinner at 7",
      [
        "Fri 9 AM Breakfast",
        "Fri 10 AM Ski",
        "Fri 12:30 PM Lunch",
        "Fri 3 PM Spa",
        "Fri 7 PM Dinner",
      ],
    ],
    [
      "Friday drive up Saturday ski Sunday drive home",
      ["Fri Drive up", "Sat Ski", "Sun Drive home"],
    ],
    [
      "Friday we leave at 8 AM drive to Vermont stop for lunch in Brattleboro around 11:30 get to the hotel at 3 check in and then dinner at 7",
      [
        "Fri 8 AM Drive to Vermont",
        "Fri 11:30 AM Lunch in Brattleboro",
        "Fri 3 PM Check in",
        "Fri 7 PM Dinner",
      ],
    ],
    // The only day comes last, and is meant for all of it.
    [
      "Breakfast at 9 lunch at 12:30 and dinner at 7 on Saturday",
      ["Sat 9 AM Breakfast", "Sat 12:30 PM Lunch", "Sat 7 PM Dinner"],
    ],
    // Nothing but the hours says that these are three.
    [
      "Saturday pastries at 9 curling at 11 karaoke at 9 PM",
      ["Sat 9 AM Pastries", "Sat 11 AM Curling", "Sat 9 PM Karaoke"],
    ],
    // The standard parts among the rest, each with its own short name.
    [
      "Friday drive to Lakeport at 9 check into Pine Lodge at 3 get ready for dinner at 5 dinner at The Barn at 7 watch the fireworks at 10 go to bed at 11",
      [
        "Fri 9 AM Drive to Lakeport",
        "Fri 3 PM Pine Lodge",
        "Fri 5 PM Getting ready for dinner",
        "Fri 7 PM Dinner at The Barn",
        "Fri 10 PM Fireworks",
        "Fri 11 PM Sleep",
      ],
    ],
    [
      "Saturday get up at 8 have breakfast at the diner visit the button factory at 11 eat at Nellie's at 1 pack my bags at 4",
      [
        "Sat 8 AM Breakfast at the diner (Get up at 8)",
        "Sat 11 AM Button factory",
        "Sat 1 PM Lunch at Nellie's",
        "Sat 4 PM Packing",
      ],
    ],
    [
      "On Friday we are going to get ready for dinner, which is at 7 p.m. at The Bistro",
      [
        "Fri Before dinner Getting ready for dinner",
        "Fri 7 PM Dinner at The Bistro",
      ],
    ],
  ])("%s", (said, expected) => {
    expect(plans(said)).toEqual(expected);
  });
});

describe("a long sentence about one plan", () => {
  it.each([
    [
      "We're going to drive up to Stowe on Friday morning and leave the house around 9 so we get there by lunchtime",
      [
        "Fri 9 AM Drive up to Stowe (So we get there by lunchtime. Leave the house at 9am)",
      ],
    ],
    [
      "Dinner with Sam's parents at the Pine Lodge on Friday night at 7:30 because it's his mom's birthday",
      [
        "Fri 7:30 PM Dinner at the Pine Lodge (Because it's his mom's birthday. With Sam's parents)",
      ],
    ],
    [
      "Pick up ski rentals at Pinnacle Sports on Friday at 5 PM before they close at 6",
      [
        "Fri 5 PM Pick up ski rentals at Pinnacle Sports (Before they close at 6)",
      ],
    ],
    [
      "Ski lesson at 10 AM Saturday for two hours at Stowe Mountain Resort meet at the ski school desk",
      [
        "Sat 10 AM Ski lesson at Stowe Mountain Resort (Meet at the ski school desk)",
      ],
    ],
    [
      "Go to the Ben and Jerry's factory on Sunday at 2",
      ["Sun 2 PM The Ben and Jerry's factory"],
    ],
  ])("%s", (said, expected) => {
    expect(plans(said)).toEqual(expected);
  });
});

describe("which day several plans are on", () => {
  it.each([
    ["Breakfast at 9 ski at 10 lunch at 12:30", true],
    ["Friday drive up Saturday ski", false],
    ["Breakfast at 9 lunch at 12:30 and dinner at 7 on Saturday", false],
    ["Move dinner to 8 and cancel the spa", false],
    ["Pottery at 10 Saturday and lunch at 1", false],
    ["Pottery at 10 this Saturday and lunch at 1", false],
    ["Our train leaves at 9 AM Saturday morning and lunch is at 1", false],
    ["Pottery at 10 and lunch at 1", true],
    ["Pottery at 10 then on Saturday lunch at 1", true],
  ])("%s", (said, isOpen) => {
    expect(leavesDayOpen(said, around)).toBe(isOpen);
  });

  it("is the day that was said behind the hour, for both", () => {
    expect(plans("Pottery at 10 AM Saturday and lunch at 1 PM")).toEqual([
      "Sat 10 AM Pottery",
      "Sat 1 PM Lunch",
    ]);
  });

  it("asks when breakfast is told after dinner, once for all after it", () => {
    const all = facts();
    const { heard } = workOut(
      readTold(
        "Party at 9 PM. Wake up at 7 and get coffee. Yoga at 10. Museum at 3",
        all.around,
      ),
      all,
    );
    const rows = rowsOf(heard);
    expect(rows.map(asksDay)).toEqual([false, true, true, true]);
    const daysOf = (now: typeof rows) =>
      now.map((row) => {
        const step = stepOf(row);
        return step?.do === "plan" ? step.draft.day : null;
      });
    const [day] = daysOf(rows);
    const next = all.around.days[all.around.days.indexOf(day ?? "") + 1];
    expect(daysOf(answered(rows, 1, 0))).toEqual([day, next, next, next]);
    expect(daysOf(answered(rows, 1, 1))).toEqual([day, day, day, day]);
  });
});
