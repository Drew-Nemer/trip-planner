"use client";

import type { ReactNode } from "react";
import type { LooseTime } from "@/features/itinerary/loose-time";
import { formatWeekday } from "@/lib/dates";
import type { Question } from "./ask-first";
import type { Picks } from "./draft";
import { DayChip, dayWords, HourChip } from "./plan-chips";

const PARTS: { part: LooseTime; says: string }[] = [
  { part: "morning", says: "Morning" },
  { part: "afternoon", says: "Afternoon" },
  { part: "evening", says: "Evening" },
];
/** More than this many buttons is a calendar, and no quick answer. */
const MOST_DAYS = 7;

/**
 * The one thing that is asked before a plan is saved. It stands where the
 * plan's buttons were, so there is nothing else to tap by mistake.
 */
export function FirstQuestion({
  question,
  days,
  near,
  isSeveral = false,
  onAnswer,
}: {
  question: Question;
  days: string[];
  /** The day in view, from where a long trip offers its days. */
  near: string;
  /** It is about several plans, that may be on more than one day. */
  isSeveral?: boolean;
  onAnswer: (picks: Picks) => void;
}) {
  if (question.asks === "time") {
    return (
      <Asked title={`When on ${formatWeekday(question.day)}?`}>
        <PartAnswers onPick={onAnswer} />
        <HourChip onPick={(at) => onAnswer({ when: { at } })} />
        <Answer isQuiet onPick={() => onAnswer({ when: null })}>
          Not sure yet
        </Answer>
      </Asked>
    );
  }
  const from = Math.max(
    0,
    Math.min(days.indexOf(near), days.length - MOST_DAYS),
  );
  const offered =
    question.days.length > MOST_DAYS
      ? question.days.slice(from, from + MOST_DAYS)
      : question.days;
  return (
    <Asked title="Which day?">
      {offered.map((day) => (
        <Answer key={day} onPick={() => onAnswer({ day })}>
          {dayWords(day, days)}
        </Answer>
      ))}
      {offered.length < days.length && (
        <DayChip
          day={null}
          days={days}
          none="Another day"
          onPick={(day) => day && onAnswer({ day })}
        />
      )}
      <Answer isQuiet onPick={() => onAnswer({ day: null })}>
        {isSeveral ? "More than one day" : "Not sure yet"}
      </Answer>
    </Asked>
  );
}

/** Which part of the day, one tap each. */
export const PartAnswers = ({ onPick }: { onPick: (picks: Picks) => void }) =>
  PARTS.map(({ part, says }) => (
    <Answer key={part} onPick={() => onPick({ when: { part } })}>
      {says}
    </Answer>
  ));

const Asked = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset className="flex min-w-0 flex-wrap gap-2">
    <legend className="as-typed px-1 pt-1 pb-2 text-xl/6 font-extrabold">
      {title}
    </legend>
    {children}
  </fieldset>
);

const Answer = ({
  isQuiet = false,
  onPick,
  children,
}: {
  /** The way out, which is no answer. */
  isQuiet?: boolean;
  onPick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    onClick={onPick}
    className={`press as-typed min-h-12 cursor-pointer rounded-2xl px-4 text-base font-bold ${isQuiet ? "text-muted-foreground" : "border border-foreground/20 bg-glass-strong hover:border-foreground/40"}`}
  >
    {children}
  </button>
);
