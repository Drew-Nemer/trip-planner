import { describe, expect, it } from "vitest";
import type { PlanTiming } from "@/features/travel/timing";
import type { ActivityCategory } from "@/lib/database.types";
import { eveningTitle, journeyText, leaveTitle, whatFor } from "./wording";

const plan = (
  title: string,
  category: ActivityCategory = "activity",
  start_time: string | null = "18:45:00",
) => ({ title, category, start_time });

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
    ["Check in at the Fieldstone Lodge", "to check in at the Fieldstone Lodge"],
    ["Back to the lodge", "to get back to the lodge"],
    ["Heading back", "to get back"],
    ["Trapp Family tour", "for Trapp Family tour"],
    ["Cheese tour", "for the Cheese tour"],
    ["Visit the cheese cave", "to visit the cheese cave"],
    ["Seesaw Cafe", "for Seesaw Cafe"],
    ["Watchtower brunch", "for Watchtower brunch"],
  ])("%s reads %s", (title, said) => {
    expect(whatFor(plan(title))).toBe(said);
  });
});

describe("titles", () => {
  it("say what to do and when", () => {
    expect(leaveTitle(plan("Dinner at Harrison's", "food"), "18:15")).toBe(
      "Leave by 6:15 PM for dinner at Harrison's",
    );
    expect(eveningTitle(plan("The train", "travel"), "08:05")).toBe(
      "Tomorrow: leave by 8:05 AM for the train",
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
      "25 min drive from Pine Lodge + 10 min to spare. Starts at 6:45 PM.",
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
      "25 min on foot from Pine Lodge + 10 min to spare. Leaves at 6:45 PM.",
    );
    expect(journeyText(plan("Pine Lodge", "lodging"), timing)).toContain(
      "Check-in is at 6:45 PM.",
    );
  });
});
