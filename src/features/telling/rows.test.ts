import { describe, expect, it } from "vitest";
import { readTold } from "./by-rules";
import { isOpen, leftToSay, picked, rowsOf, stepOf, withStep } from "./rows";
import { facts } from "./test-trip";
import { workOut } from "./work-out";

const all = facts();
const told = (text: string) => workOut(readTold(text, all.around), all);
const planIn = (text: string) => {
  const [row] = rowsOf(told(text).heard);
  const step = stepOf(row);
  if (step?.do !== "plan") throw new Error("not a plan");
  return { row, step };
};

describe("the list to look over", () => {
  it("asks which one, and takes the answer", () => {
    const [row] = rowsOf(told("Move dinner to 8").heard);
    expect(row.may.length).toBeGreaterThan(1);
    expect(isOpen(row)).toBe(true);
    const answered = { ...row, at: 1 };
    expect(isOpen(answered)).toBe(false);
    expect(stepOf(answered)).toBe(row.may[1]);
  });
  it("asks for a day when the one named is not on the trip", () => {
    const { row, step } = planIn("Massage on June 3 at 2pm");
    expect(isOpen(row)).toBe(true);
    const day = all.around.days[1];
    const moved = withStep(row, picked(step, { day }, all.around));
    expect(isOpen(moved)).toBe(false);
    expect(stepOf(moved)).toMatchObject({ draft: { day } });
  });
  it("keeps what was picked before when something else is picked", () => {
    const { step } = planIn("Massage Saturday at 3");
    const day = all.around.days[0];
    const once = picked(step, { day }, all.around);
    const place = {
      choice: { goes_to: null, location: "Spa Eastman" },
      says: "Spa Eastman",
    };
    const twice = picked(once, { place }, all.around);
    expect(twice.picks).toEqual({ day, place });
    expect(twice.draft.day).toBe(day);
  });
});

describe("what stays in the line", () => {
  it("is what was not understood, not what is so already", () => {
    expect(
      leftToSay([
        { said: "Blah blah", why: null },
        { said: "I packed the boots", why: "In the bag already.", isSo: true },
        { said: "How far is it?", why: "No answer.", isQuestion: true },
        { said: "Whatever", why: null },
      ]),
    ).toBe("Blah blah. Whatever");
  });
});
