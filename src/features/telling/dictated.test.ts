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

const [FRI, SAT, SUN] = ["2027-01-01", "2027-01-02", "2027-01-03"];
const around = { days: [FRI, SAT, SUN], near: FRI, today: null };
const WEEKDAY = new Map([
  [FRI, "Fri"],
  [SAT, "Sat"],
  [SUN, "Sun"],
]);

/** "Fri 7 AM Breakfast at the lodge (Wake up at 7 AM)", for each plan. */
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
    [
      "Take coach from Boston to Dorset and arrive at 2:40 PM",
      ["Fri Afternoon Coach to Dorset (Arrives at 2:40 PM. From Boston)"],
    ],
    ["Check into Maple Ridge Lodge at 3 PM", ["Fri 3 PM Maple Ridge Lodge"]],
    [
      "Shower and get ready to explore Dorset",
      ["Fri Get ready (Shower. To explore Dorset)"],
    ],
    [
      "Get dinner at a cute pub somewhere in Dorset",
      ["Fri Dinner Dinner at a cute pub (Somewhere in Dorset)"],
    ],
    [
      "Return to Mapleridge Lodge and rest for the evening, take cute photos",
      ["Fri Evening Back to Mapleridge Lodge (Rest)", "Fri Cute photos"],
    ],
    [
      "Wake up at 7 AM and have breakfast at the lodge",
      ["Fri 7 AM Breakfast at the lodge (Wake up at 7 AM)"],
    ],
    [
      "Take shuttle to Bromley ski resort",
      ["Fri Shuttle to Bromley ski resort"],
    ],
    ["Do skiing and snowmobiling", ["Fri Skiing", "Fri Snowmobiling"]],
    ["Make way back to the shuttle at 4 PM", ["Fri 4 PM Back to the shuttle"]],
    [
      "Get to the lodge and prepare for dinner at the sleepy fox",
      [
        "Fri Get to the lodge",
        "Fri Before dinner Get ready for dinner (Dinner at the sleepy fox)",
      ],
    ],
    ["Dinner reservation at 7:45 PM", ["Fri 7:45 PM Dinner"]],
    ["Return to lodge take you pictures", ["Fri Back to lodge", "Fri Photos"]],
    ["Have breakfast at 7 AM", ["Fri 7 AM Breakfast"]],
    [
      "Go horse riding at Dorset stables, taking pictures",
      ["Fri Horse riding at Dorset stables (Taking pictures)"],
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
      "Take the train from Penn Station at 9:15 AM arriving in Dorset at 2:40 PM",
      ["Fri 9:15 AM Train to Dorset (From Penn Station)"],
    ],
    [
      "After skiing get hot chocolate at the base lodge",
      ["Fri Hot chocolate at the base lodge (After skiing)"],
    ],
    [
      "Afternoon free time then dinner",
      ["Fri Afternoon Afternoon free time", "Fri Dinner Dinner"],
    ],
    ["Take", []],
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
      "Friday drive to Dorset at 9 check into Pine Lodge at 3 get ready for dinner at 5 dinner at The Barn at 7 watch the fireworks at 10 go to bed at 11",
      [
        "Fri 9 AM Drive to Dorset",
        "Fri 3 PM Pine Lodge",
        "Fri 5 PM Get ready for dinner",
        "Fri 7 PM Dinner at The Barn",
        "Fri 10 PM Fireworks",
        "Fri 11 PM Sleep",
      ],
    ],
    [
      "Saturday wake up at 8 get breakfast at the lodge visit the cheese factory at 11 eat at Nellie's at 1 pack my bags at 4",
      [
        "Sat 8 AM Breakfast at the lodge (Wake up at 8)",
        "Sat 11 AM Cheese factory",
        "Sat 1 PM Lunch at Nellie's",
        "Sat 4 PM Packing",
      ],
    ],
    [
      "On Friday we are going to get ready for dinner, which is at 7 p.m. at The Bistro",
      [
        "Fri Before dinner Get ready for dinner",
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
  ])("%s", (said, isOpen) => {
    expect(leavesDayOpen(said, around)).toBe(isOpen);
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
