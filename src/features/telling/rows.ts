/** The list she looks over: what each row stands for until it is saved. */
import type { Around } from "@/features/add-plan/day-in-line";
import type { Picks } from "@/features/add-plan/draft";
import type { Heard, PlanToAdd, Step, Told } from "./steps";
import { draftOf } from "./told-plans";

export type Row = {
  said: string;
  may: Step[];
  /** Which of them it is. Null while that is a question to her. */
  at: number | null;
  isLeftOut: boolean;
};

export const rowsOf = (heard: Heard[]): Row[] =>
  heard.map(({ said, may }) => ({
    said,
    may,
    at: may.length === 1 ? 0 : null,
    isLeftOut: false,
  }));

/** What a row comes to, or null while it is a question. */
export const stepOf = ({ may, at }: Row): Step | null =>
  at === null ? null : (may[at] ?? null);

/** Something has to be tapped before it can be saved: which one, or what day. */
export function isOpen(row: Row): boolean {
  const step = stepOf(row);
  return step === null || (step.do === "plan" && step.outside !== null);
}

/** A new plan with something picked for it: another day, time or place. */
export function picked(step: PlanToAdd, next: Picks, around: Around) {
  const picks = { ...step.picks, ...next };
  return {
    ...step,
    picks,
    draft: draftOf({ ...step, picks }, around),
    outside: next.day === undefined ? step.outside : null,
  };
}

/** The same row with its step in place of the one that was picked. */
export const withStep = (row: Row, step: Step): Row => ({
  ...row,
  may: row.may.map((one, at) => (at === row.at ? step : one)),
});

/**
 * What stays in the line once the rest is saved: what was not understood, to
 * say it another way. What is so already, or was asked, has been dealt with.
 */
export const leftToSay = (rest: Told["rest"]) =>
  rest
    .filter(({ isSo, isQuestion }) => !isSo && !isQuestion)
    .map(({ said }) => said)
    .join(". ");
