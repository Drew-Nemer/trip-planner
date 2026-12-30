"use client";

import type { ReactNode } from "react";
import type { LooseTime } from "@/features/itinerary/loose-time";
import { toClock } from "@/features/itinerary/slots";
import { formatTime, formatWeekday } from "@/lib/dates";
import { openStay, type Question } from "./ask-first";
import type { Draft, Picks } from "./draft";
import type { StaySide } from "./of-stay";
import { DayChip, dayWords, HourChip } from "./plan-chips";

const PARTS: { part: LooseTime; says: string }[] = [
  { part: "morning", says: "Morning" },
  { part: "afternoon", says: "Afternoon" },
  { part: "evening", says: "Evening" },
];
/** When most places have it, in minutes. */
const USUAL: Record<StaySide, number[]> = {
  in: [15 * 60, 16 * 60],
  out: [10 * 60, 11 * 60],
};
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
  const title = titleOf(question);
  switch (question.asks) {
    case "time":
      return (
        <Asked title={title}>
          <PartAnswers onPick={onAnswer} />
          <HourChip onPick={(at) => onAnswer({ when: { at } })} />
          <Answer isQuiet onPick={() => onAnswer({ when: null })}>
            Not sure yet
          </Answer>
        </Asked>
      );
    case "hour":
      return (
        <Asked title={title}>
          {USUAL[question.side].map((at) => (
            <Answer key={at} onPick={() => onAnswer({ when: { at } })}>
              {formatTime(toClock(at))}
            </Answer>
          ))}
          <HourChip onPick={(at) => onAnswer({ when: { at } })} />
          <Answer isQuiet onPick={() => onAnswer({ when: null })}>
            Not sure yet
          </Answer>
        </Asked>
      );
    case "booked":
      return (
        <Asked title={title}>
          <BookedAnswers onPick={onAnswer} />
        </Asked>
      );
    case "until":
      return (
        <Asked title={title}>
          <DayAnswers
            offered={question.days}
            days={days}
            near={question.days[0]}
            onPick={(until) => onAnswer({ until })}
          />
          <Answer
            isQuiet
            // It has to end some day, and the trip's last is the likeliest.
            onPick={() => onAnswer({ until: question.days.at(-1) })}
          >
            Not sure yet
          </Answer>
        </Asked>
      );
    case "day":
      return (
        <Asked title={title}>
          <DayAnswers
            offered={question.days}
            all={days}
            days={days}
            near={near}
            onPick={(day) => onAnswer({ day })}
          />
          <Answer isQuiet onPick={() => onAnswer({ day: null })}>
            {isSeveral ? "More than one day" : "Not sure yet"}
          </Answer>
        </Asked>
      );
  }
}

function titleOf(question: Question): string {
  switch (question.asks) {
    case "time":
      return `When on ${formatWeekday(question.day)}?`;
    case "day":
      return question.isStay ? "When do you check in?" : "Which day?";
    case "until":
      return "When do you check out?";
    case "booked":
      return `Is ${question.name} booked?`;
    case "hour":
      return `What time do you check ${question.side}?`;
  }
}

/** The days it can be, one tap each. A long trip has the rest in a list. */
function DayAnswers({
  offered,
  all = offered,
  days,
  near,
  onPick,
}: {
  offered: string[];
  /** Every day it can be, where only the likely ones are offered. */
  all?: string[];
  days: string[];
  near: string;
  onPick: (day: string) => void;
}) {
  const from = Math.max(
    0,
    Math.min(offered.indexOf(near), offered.length - MOST_DAYS),
  );
  const shown =
    offered.length > MOST_DAYS
      ? offered.slice(from, from + MOST_DAYS)
      : offered;
  return (
    <>
      {shown.map((day) => (
        <Answer key={day} onPick={() => onPick(day)}>
          {dayWords(day, days)}
        </Answer>
      ))}
      {shown.length < all.length && (
        <DayChip
          day={null}
          days={all}
          none="Another day"
          onPick={(day) => day && onPick(day)}
        />
      )}
    </>
  );
}

const BookedAnswers = ({ onPick }: { onPick: (picks: Picks) => void }) => (
  <>
    <Answer onPick={() => onPick({ status: "booked" })}>Yes, booked</Answer>
    <Answer onPick={() => onPick({ status: "planned" })}>Not yet</Answer>
  </>
);

/** What is still open about a place to stay, under it in the list. */
export function StayAnswers({
  draft,
  days,
  onPick,
}: {
  draft: Draft;
  days: string[];
  onPick: (picks: Picks) => void;
}) {
  const question = openStay(draft, days);
  if (!question) return null;
  return (
    <fieldset className="flex w-full min-w-0 flex-wrap gap-1.5">
      <legend className="as-typed pb-1.5 text-[0.95rem] font-bold">
        {question.asks === "booked" ? "Is it booked?" : titleOf(question)}
      </legend>
      {question.asks === "until" ? (
        <DayAnswers
          offered={question.days}
          days={days}
          near={question.days[0]}
          onPick={(until) => onPick({ until })}
        />
      ) : (
        <BookedAnswers onPick={onPick} />
      )}
    </fieldset>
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
