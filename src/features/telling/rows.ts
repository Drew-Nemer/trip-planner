/** The list she looks over: what each row stands for until it is saved. */
import type { Around } from "@/features/add-plan/day-in-line";
import type { Picks } from "@/features/add-plan/draft";
import {
  HEADING_KEYS,
  type HeadingKey,
  headingOf,
} from "@/features/packing/headings";
import type { Heard, PlanToAdd, Step, Told } from "./steps";
import { draftOf } from "./told-plans";

export type Row = {
  said: string;
  may: Step[];
  /** Which of them it is. Null while that is a question to her. */
  at: number | null;
  isLeftOut: boolean;
  /** What a new thing stands under. */
  under: Under | null;
};

/** As on the packing list, and what is only got there has its own. */
type Under = { key: HeadingKey | "home"; label: string };
const ORDER: Under["key"][] = [...HEADING_KEYS, "home"];

function underOf(may: Step[]): Under | null {
  const [thing, ...more] = may;
  if (thing?.do !== "pack" || more.length > 0) return null;
  return thing.isGot
    ? { key: "home", label: "To take home" }
    : headingOf(thing.name, thing.group);
}

const placeOf = ({ under }: Row) => (under ? ORDER.indexOf(under.key) : -1);

/** Plans in the order they were told, then the things, alike ones together. */
export const rowsOf = (heard: Heard[]): Row[] =>
  heard
    .map(({ said, may }) => ({
      said,
      may,
      at: may.length === 1 ? 0 : null,
      isLeftOut: false,
      under: underOf(may),
    }))
    .sort((a, b) => placeOf(a) - placeOf(b));

/** The heading to stand above a row: only the first one under it says it. */
export const headingAbove = (rows: Row[], at: number): string | null => {
  const { under } = rows[at];
  return under && rows[at - 1]?.under?.key !== under.key ? under.label : null;
};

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

/** Whether all a row asks is on which day its plan is. */
export const asksDay = ({ may }: Row) =>
  may.length > 1 &&
  may.every((one) => one.do === "plan" && one.draft.title !== "") &&
  new Set(may.map((one) => one.do === "plan" && one.draft.title)).size === 1 &&
  new Set(may.map((one) => one.do === "plan" && one.draft.day)).size ===
    may.length;

/** Whether it is the one plan that is there, or a new one beside it. */
export const asksIfNew = ({ may: [first, second, ...more] }: Row) =>
  first?.do === "change" && second?.do === "plan" && more.length === 0;

const daysOf = ({ may }: Row) =>
  may.map((one) => (one.do === "plan" ? one.draft.day : null)).join();

/**
 * The rows once one of them is answered. "Saturday" for the breakfast is
 * Saturday for the skiing told right after it.
 */
export function answered(rows: Row[], at: number, answer: number): Row[] {
  const row = rows[at];
  return rows.map((one, i) => {
    const goesAlong =
      i > at && one.at === null && asksDay(one) && daysOf(one) === daysOf(row);
    return i === at || goesAlong ? { ...one, at: answer } : one;
  });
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
