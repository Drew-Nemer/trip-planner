import { describe, expect, it } from "vitest";
import { askFirst, type Before } from "./ask-first";
import { type Picks, readDraft } from "./draft";

const [FRI, SAT, SUN] = ["2027-03-05", "2027-03-06", "2027-03-07"];
const days = [FRI, SAT, SUN];

function ask(
  line: string,
  {
    before = null as Before | null,
    isDaySure = true,
    picks = {} as Picks,
    near = FRI,
  } = {},
) {
  const draft = readDraft(line, picks, { days, near, today: null });
  const isTimeOpen = picks.when === undefined;
  const question = askFirst(draft, { days, before, isDaySure, isTimeOpen });
  return question && "days" in question
    ? question.days
    : (question?.asks ?? null);
}

describe("which day", () => {
  it("is asked once, when nothing says so", () => {
    expect(ask("Skating at 2pm", { isDaySure: false })).toEqual(days);
    expect(ask("Skating at 2pm")).toBeNull();
    expect(ask("Skating Saturday at 2pm", { isDaySure: false })).toBeNull();
    expect(
      ask("Skating at 2pm", { isDaySure: false, picks: { day: SUN } }),
    ).toBeNull();
  });

  it("is asked again when a plan goes back in time, the next day first", () => {
    const dinner = { day: FRI, at: 19 * 60 };
    expect(ask("Breakfast at 7am", { before: dinner })).toEqual([SAT, FRI]);
    expect(ask("Breakfast", { before: dinner })).toEqual([SAT, FRI]);
    expect(ask("Wake up and get waffles", { before: dinner })).toEqual([
      SAT,
      FRI,
    ]);
    // Drinks before it are that same evening.
    expect(ask("Drinks at 6pm", { before: dinner })).toBeNull();
    expect(ask("Fireworks at 9pm", { before: dinner })).toBeNull();
    expect(ask("Breakfast Friday 7am", { before: dinner })).toBeNull();
    // She said Friday, so it is Friday.
    const picks = { day: FRI };
    expect(ask("Breakfast at 7am", { before: dinner, picks })).toBeNull();
  });

  it("is not asked when there is no day after", () => {
    const before = { day: SUN, at: 19 * 60 };
    expect(ask("Breakfast at 7am", { before, near: SUN })).toBeNull();
  });
});

describe("when", () => {
  it("is asked for a plan that doesn't say", () => {
    expect(ask("Skating")).toBe("time");
    expect(ask("Skating in the afternoon")).toBeNull();
    expect(ask("Lunch at the deli")).toBeNull();
    expect(ask("Get ready for dinner")).toBeNull();
    // "Not sure yet" is an answer.
    expect(ask("Skating", { picks: { when: null } })).toBeNull();
  });

  it("is not asked where it doesn't matter", () => {
    expect(ask("Check out")).toBeNull();
    expect(ask("Maybe skating")).toBeNull();
    expect(ask("Skating", { picks: { day: null } })).toBeNull();
  });

  it("is never asked of a place to stay", () => {
    expect(ask("Check into Pine Lodge", { near: SAT })).toBe("booked");
  });

  it("comes after the day", () => {
    expect(ask("Skating", { isDaySure: false })).toEqual(days);
    expect(ask("Skating", { picks: { day: SAT } })).toBe("time");
  });
});

describe("a place to stay", () => {
  const booked = { status: "booked" } as const;

  it("asks when they check in, when they leave, and if it is booked", () => {
    expect(ask("Pine Lodge", { isDaySure: false })).toEqual(days);
    expect(ask("Pine Lodge Friday")).toEqual([SAT, SUN]);
    expect(ask("Pine Lodge Friday", { picks: { until: SUN } })).toBe("booked");
    const picks = { until: SUN, ...booked };
    expect(ask("Pine Lodge Friday", { picks })).toBeNull();
  });

  it("asks nothing that was said", () => {
    expect(ask("Pine Lodge, Friday to Sunday")).toBe("booked");
    expect(ask("Pine Lodge for 2 nights Friday")).toBe("booked");
    expect(ask("Pine Lodge Friday, booked")).toEqual([SAT, SUN]);
    expect(ask("Pine Lodge Friday to Sunday booked")).toBeNull();
    expect(ask("Pine Lodge Friday to Sunday, not booked yet")).toBeNull();
    // There is only one day left to leave on.
    expect(ask("Pine Lodge Saturday", { picks: booked })).toBeNull();
  });

  it("asks nothing of leaving, or of what only is at a hotel", () => {
    expect(ask("Check out at 11", { near: SUN })).toBeNull();
    expect(ask("Dinner at the hotel at 7")).toBeNull();
    expect(ask("Relax at the lodge at 4")).toBeNull();
  });
});
