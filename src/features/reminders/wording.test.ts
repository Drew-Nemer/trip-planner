import { describe, expect, it } from "vitest";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity, ActivityCategory } from "@/lib/database.types";
import {
  eveningWords,
  journeyText,
  leaveTitle,
  readyText,
  readyTitle,
  whatFor,
} from "./wording";

const plan = (
  title: string,
  category: ActivityCategory = "activity",
  start_time: string | null = "18:45:00",
) => ({
  title,
  category,
  start_time,
  end_time: null,
  travel_minutes: null,
  location: null,
});

const timing: PlanTiming = {
  travelMinutes: 25,
  guess: false,
  spareMinutes: 10,
  departs: null,
  from: "Pine Lodge",
  leaveBy: "18:15",
  getReadyBy: null,
  changing: false,
  mode: "drive",
  locked: false,
};

describe("whatFor", () => {
  it.each([
    ["Dinner at Harrison's", "for dinner at Harrison's"],
    ["Harrison's", "for Harrison's"],
    ["Ski lesson", "for the ski lesson"],
    ["Ski at Mount Mansfield", "to ski at Mount Mansfield"],
    ["Train to Burlington", "for the train to Burlington"],
    ["Amtrak train home", "for the Amtrak train home"],
    ["Check in at the Fieldstone Lodge", "to check in at the Fieldstone Lodge"],
    ["Back to the lodge", "to get back to the lodge"],
    ["Heading back", "to get back"],
    ["Drive home", "to drive home"],
    ["Drive to the mountains", "to drive to the mountains"],
    ["Trapp Family tour", "for Trapp Family tour"],
    ["Cheese tour", "for the Cheese tour"],
    ["Visit the cheese cave", "to visit the cheese cave"],
    ["Seesaw Cafe", "for Seesaw Cafe"],
    ["Watchtower brunch", "for Watchtower brunch"],
  ])("%s reads %s", (title, said) => {
    expect(whatFor(plan(title))).toBe(said);
  });

  it.each([
    ["Coach arrives in Dorset", "for the coach to Dorset"],
    [
      "Coach from Boston arrives in Dorset",
      "for the coach from Boston to Dorset",
    ],
    ["Flight arrival", "for the flight"],
    ["Coach to Dorset", "for the coach to Dorset"],
    ["Arrive in Dorset", "to arrive in Dorset"],
  ])("the journey %s reads %s", (title, said) => {
    expect(whatFor({ title, category: "travel" })).toBe(said);
  });
});

describe("titles", () => {
  it("say what to do and when", () => {
    expect(leaveTitle(plan("Dinner at Harrison's", "food"), "18:15")).toBe(
      "Leave by 6:15 PM for dinner at Harrison's",
    );
    expect(readyTitle(plan("Dinner", "food"), "17:10", true)).toBe(
      "Change at 5:10 PM for dinner",
    );
  });

  it("shorten a long name at a word, never the time", () => {
    const title = leaveTitle(
      plan("Shelburne Museum winter lights and hot chocolate evening"),
      "16:40",
    );
    expect(title).toMatch(/^Leave by 4:40 PM for Shelburne Museum .*\w…$/);
    expect(title.length).toBeLessThanOrEqual(52);
  });
});

describe("journeyText", () => {
  it("says how far, from where, and when it starts", () => {
    expect(journeyText(plan("Dinner", "food"), timing)).toBe(
      "Starts at 6:45 PM. 25 min drive from Pine Lodge + 10 min to spare.",
    );
  });

  it("leaves out what nobody knows", () => {
    expect(
      journeyText(plan("Dinner", "food", null), {
        ...timing,
        from: "where you are",
      }),
    ).toBe("25 min drive + 10 min to spare.");
  });

  it("fits a train and a check-in", () => {
    expect(
      journeyText(plan("Train home", "travel"), { ...timing, mode: "walk" }),
    ).toBe(
      "Leaves at 6:45 PM. 25 min on foot from Pine Lodge + 10 min to spare.",
    );
    expect(journeyText(plan("Pine Lodge", "lodging"), timing)).toContain(
      "Check-in is at 6:45 PM.",
    );
  });
});

describe("readyText", () => {
  it("does without a look that has no name", () => {
    expect(readyText({ own_name: null, look: null }, "18:15")).toBe(
      "Leave by 6:15 PM.",
    );
    expect(
      readyText({ own_name: null, look: "Velvet dress, Black heels" }, "18:15"),
    ).toBe("Wear: Velvet dress, Black heels. Leave by 6:15 PM.");
  });
});

describe("eveningWords", () => {
  const lesson = plan("Ski lesson", "activity", "09:00:00");
  const first = { plan: lesson, timing, leaveBy: "08:25" };
  const lodge = { from: "Pine Lodge", checkOut: "11:00" };

  it("asks for an alarm only for an early start", () => {
    const words = (leaveBy: string) =>
      eveningWords({
        first: { ...first, leaveBy },
        leaving: null,
        toPack: [],
      }).body;
    expect(words("08:25")).toMatch(/^Set your wake-up alarm in Clock\. Starts/);
    expect(words("11:00")).toMatch(/^Starts at 9 AM\. 25 min drive/);
  });

  it("goes by the check-out when that comes first", () => {
    expect(
      eveningWords({
        first: { ...first, leaveBy: "12:00" },
        leaving: lodge,
        toPack: [],
      }),
    ).toEqual({
      title: "Tomorrow: check out of Pine Lodge by 11 AM",
      body: "Leave by 12 PM for the ski lesson.",
    });
  });

  it("asks to check only what somebody can't know yet", () => {
    const evening = (plan: Partial<Activity>) =>
      eveningWords({
        first: {
          plan: {
            title: "Breakfast",
            category: "food",
            start_time: "07:30",
            end_time: null,
            travel_minutes: null,
            location: null,
            ...plan,
          },
          timing: null,
          leaveBy: null,
        },
        leaving: null,
        toPack: [],
      });
    const alarm = "Set your wake-up alarm in Clock.";
    expect(evening({}).body).toBe(
      `${alarm} If it isn’t close by, check the way there tonight.`,
    );
    expect(evening({ title: "Wake up", goes_to: "stay" })).toEqual({
      title: "Tomorrow: wake up at 7:30 AM",
      body: alarm,
    });
    expect(
      evening({
        title: "Arrive in Burlington",
        category: "travel",
        start_time: "14:40",
      }),
    ).toEqual({
      title: "Tomorrow: arrive in Burlington at 2:40 PM",
      body: "Check tonight when you have to set off.",
    });
    const coach = { category: "travel" as const, start_time: "14:40" };
    expect(evening({ ...coach, title: "Coach arrives in Dorset" })).toEqual({
      title: "Tomorrow: coach arrives in Dorset at 2:40 PM",
      body: "Check tonight when you have to set off.",
    });
    const ends = { start_time: null, end_time: "14:40" };
    expect(evening({ ...coach, ...ends, title: "Coach to Dorset" })).toEqual({
      title: "Tomorrow: coach to Dorset, arrives 2:40 PM",
      body: "Check tonight when you have to set off.",
    });
  });

  it("puts packing first, by name and by number", () => {
    const { title, body } = eveningWords({
      first,
      leaving: lodge,
      toPack: ["Gold necklace", "Black boots", "Scarf", "Hat"],
    });
    expect(title).toBe("Pack tonight: 4 things. Leave by 8:25 AM");
    expect(body).toMatch(
      /^Still out: Gold necklace, Black boots and 2 more\. Set your wake-up alarm in Clock\. Leave by 8:25 AM for the ski lesson\. Check out by 11 AM\.$/,
    );
    expect(
      eveningWords({ first: null, leaving: lodge, toPack: ["Hat"] }).title,
    ).toBe("Pack tonight: 1 thing. Check out by 11 AM");
  });

  it("never makes a title longer than a phone shows", () => {
    const long = "The Lodge at Spruce Peak and its Mountain Cottages";
    const titles = [
      { first: null, leaving: { from: long, checkOut: "11:30" }, toPack: [] },
      { first: null, leaving: { from: long, checkOut: null }, toPack: [] },
      {
        first: { ...first, leaveBy: "10:25" },
        leaving: { from: long, checkOut: "11:30" },
        toPack: Array.from({ length: 48 }, (_, at) => `Thing ${at}`),
      },
    ].map((tomorrow) => eveningWords(tomorrow).title);
    for (const title of titles) expect(title.length).toBeLessThanOrEqual(52);
    expect(titles[1]).toMatch(/^You leave The Lodge at .*… tomorrow$/);
  });
});
