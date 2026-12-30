"use client";

import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import Image from "next/image";
import { type ReactNode, useId, useState } from "react";
import { useNow } from "@/components/use-now";
import { useStartAdding } from "@/features/add-plan/adding";
import { detailOf } from "@/features/day-list/detail";
import { partOfDay } from "@/features/itinerary/loose-time";
import { isStay } from "@/features/itinerary/slots";
import { useSkipped } from "@/features/next-step/skipped";
import type { NextStep } from "@/features/next-step/steps";
import { PlanImage } from "@/features/photos/own-photos";
import { OBJECTS } from "@/features/pictures/set";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { planObject } from "@/features/plan-panel/track";
import type { StillOpen } from "@/features/still-open/open";
import { OpenMark } from "@/features/still-open/open-mark";
import { useStillOpen } from "@/features/still-open/still-open-plans";
import { Goers } from "@/features/who-goes/faces";
import type { Stamp } from "@/lib/clock";
import type { Activity, Person } from "@/lib/database.types";
import { formatMonthDay, formatTime, formatWeekday } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { namesShown, type SummaryLine } from "./summary";

type Facts = {
  /** What isn't confirmed yet, by the plan's id. */
  open: Record<string, StillOpen>;
  people: Pick<Person, "id" | "name" | "avatar">[];
  today: string | null;
};

/** The picture or the day, the words, and what a tap does. */
const LINE =
  "grid w-full grid-cols-[3.75rem_minmax(0,1fr)_auto] items-center gap-x-2 text-left";
const TAP = "press cursor-pointer rounded-xl outline-offset-[-2px]";
const QUIET = "text-foreground/72";

/**
 * The trip on one sheet, a line for each part of it. A line about one plan
 * opens that plan, and a day unfolds where it stands. What is unfolded stays
 * so while a plan is open, so closing it comes back to the same line.
 */
export function SummaryList({
  tripId,
  lines,
  start,
  nowOnServer,
  people,
}: Pick<Facts, "people"> & {
  tripId: string;
  lines: SummaryLine[];
  /** The day they leave: from then on nothing is asked for any more. */
  start: string;
  nowOnServer: Stamp | null;
}) {
  const today = useNow(nowOnServer)?.today ?? null;
  const facts = { people, open: useStillOpen(), today };
  const skipped = useSkipped(tripId);
  const [unfolded, setUnfolded] = useState<string[]>([]);
  const isUnderWay = today !== null && today >= start;
  const shown = lines.filter(
    (line) =>
      line.is !== "missing" || !(isUnderWay || skipped.includes(line.step.id)),
  );
  const fold = (key: string) =>
    setUnfolded((before) =>
      before.includes(key)
        ? before.filter((one) => one !== key)
        : [...before, key],
    );

  return (
    <ul className="divide-y divide-foreground/12">
      {shown.map((line, index) => {
        const before = shown[index - 1];
        // The second train of the way there needs no "Getting there" again.
        const label =
          line.is === "day" ||
          (before && before.is !== "day" && before.label === line.label)
            ? null
            : line.label;
        return (
          <li
            key={line.key}
            data-summary-line={line.key}
            data-tour={index === 0 ? "summary-line" : undefined}
          >
            {line.is === "plan" ? (
              <PlanLine line={line} label={label} facts={facts} />
            ) : line.is === "missing" ? (
              <MissingLine line={line} label={label} />
            ) : (
              <DayLine
                line={line}
                facts={facts}
                isUnfolded={unfolded.includes(line.key)}
                onFold={() => fold(line.key)}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Label({ children }: { children: ReactNode }) {
  return (
    <span className={`block text-[0.8125rem] leading-4.5 font-bold ${QUIET}`}>
      {children}
    </span>
  );
}

/** What is still to be settled about a plan, until its day is over. */
function markOf(plan: Activity, { open, today }: Facts): ReactNode {
  const about = open[plan.id];
  const isOver = today !== null && (plan.end_day ?? plan.day) < today;
  return about && !isOver ? <OpenMark words={about.words} /> : null;
}

/** A name with its mark, which never stands on a line by itself. */
function Marked({ words, mark }: { words: string; mark: ReactNode }) {
  if (!mark) return words;
  const last = words.lastIndexOf(" ") + 1;
  return (
    <>
      {words.slice(0, last)}
      <span className="whitespace-nowrap">
        {words.slice(last)} {mark}
      </span>
    </>
  );
}

function PlanLine({
  line: { plan, says },
  label,
  facts,
}: {
  line: Extract<SummaryLine, { is: "plan" }>;
  label: string | null;
  facts: Facts;
}) {
  const isMaybe = plan.status === "idea";
  return (
    <OpenPlan id={plan.id} className={`${LINE} ${TAP} min-h-14 py-2`}>
      <PlanImage
        planId={plan.id}
        drawing={planObject(plan)}
        className={cn("mx-auto size-11", isMaybe && "opacity-60")}
      />
      <span className="min-w-0">
        {label && <Label>{label}</Label>}
        <span
          className={cn(
            "as-typed block text-[1.0625rem] leading-5.5 font-extrabold break-words",
            isMaybe && `font-bold ${QUIET}`,
          )}
        >
          <Marked words={plan.title} mark={markOf(plan, facts)} />
        </span>
        <span
          className={`as-typed block text-[0.9375rem] leading-5 font-semibold ${QUIET}`}
        >
          {says}
        </span>
      </span>
      <ChevronRight className="mr-1 size-4.5 opacity-55" aria-hidden />
    </OpenPlan>
  );
}

/** What stands for the thing that isn't there yet. */
const PICTURES = {
  there: OBJECTS.train,
  between: OBJECTS.train,
  home: OBJECTS.train,
  stay: OBJECTS.stay,
  do: OBJECTS.outing,
} satisfies Record<NextStep["kind"], unknown>;

function MissingLine({
  line: { step, says },
  label,
}: {
  line: Extract<SummaryLine, { is: "missing" }>;
  label: string | null;
}) {
  const startAdding = useStartAdding();
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => startAdding(step.start)}
      className={`${LINE} ${TAP} min-h-14 py-2`}
    >
      <span className="mx-auto grid size-11 place-items-center rounded-xl border-[1.5px] border-dashed border-foreground/60">
        <Image
          src={PICTURES[step.kind]}
          alt=""
          unoptimized
          className="size-8 object-contain opacity-55 saturate-50"
        />
      </span>
      <span className="min-w-0">
        {label && <Label>{label}</Label>}
        <span className="as-typed block text-[1.0625rem] leading-5.5 font-bold text-[#a3190f]">
          {says}
        </span>
      </span>
      <span className="mr-0.5 flex h-9 items-center gap-1 rounded-xl bg-foreground pr-3 pl-2 text-[0.9375rem] font-bold text-background">
        <Plus className="size-4.5" strokeWidth={2.6} aria-hidden /> Add
      </span>
    </button>
  );
}

function DayLine({
  line: { day, names, says, plans },
  facts,
  isUnfolded,
  onFold,
}: {
  line: Extract<SummaryLine, { is: "day" }>;
  facts: Facts;
  isUnfolded: boolean;
  onFold: () => void;
}) {
  const id = useId();
  const startAdding = useStartAdding();
  const { today } = facts;
  const isOver = today !== null && day < today;
  const name = formatWeekday(day);
  const canAdd = !isOver;
  return (
    <>
      <button
        type="button"
        aria-expanded={isUnfolded}
        aria-controls={id}
        onClick={onFold}
        className={`${LINE} ${TAP} min-h-14 py-2`}
      >
        <span
          className={cn(
            "self-start pt-0.5 pl-1.5",
            day === today && "text-brand",
            isOver && QUIET,
          )}
        >
          <span className="block font-display text-2xl leading-6.5 whitespace-nowrap">
            <span aria-hidden>{name.slice(0, 3)}</span>
            <span className="sr-only">{name}, </span>
          </span>
          <span className="block text-[0.78125rem] leading-4 font-extrabold whitespace-nowrap">
            {day === today ? "Today" : formatMonthDay(day)}
          </span>
        </span>
        <span
          className={cn(
            "as-typed min-w-0 font-bold break-words",
            (isUnfolded || names.length === 0 || isOver) &&
              `font-semibold ${QUIET}`,
          )}
        >
          {isUnfolded ? (
            plans.length > 0 ? (
              "Tap a plan to open it"
            ) : (
              says
            )
          ) : names.length > 0 ? (
            <Names names={names} facts={facts} />
          ) : (
            says
          )}
        </span>
        <ChevronDown
          className={cn(
            "mr-1 size-4.5 opacity-55 transition-transform motion-reduce:transition-none",
            isUnfolded && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      <ul id={id} hidden={!isUnfolded} className="pb-2">
        {isUnfolded &&
          plans.map((plan) => (
            <li key={plan.id}>
              <PlanRow plan={plan} day={day} facts={facts} />
            </li>
          ))}
        {isUnfolded && canAdd && (
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => startAdding({ adds: "plan", day })}
              className={`${LINE} ${TAP} min-h-11 text-[0.9375rem] font-bold`}
            >
              <Plus className="mx-auto size-5" strokeWidth={2.4} aria-hidden />
              Add to {name}
            </button>
          </li>
        )}
      </ul>
    </>
  );
}

/**
 * What a day is about, one under the other with its hour behind it: a name can
 * be found with one look down, which it can't be in a sentence.
 */
function Names({ names, facts }: { names: Activity[]; facts: Facts }) {
  const { shown, more } = namesShown(names);
  return (
    <span className="grid gap-1 leading-5">
      {shown.map((plan) => {
        const isMaybe = plan.status === "idea";
        return (
          <span
            key={plan.id}
            className={isMaybe ? `font-semibold ${QUIET}` : undefined}
          >
            {isMaybe && "Maybe: "}
            <Marked words={plan.title} mark={markOf(plan, facts)} />
            {plan.start_time && (
              <span className={`ml-1.5 font-medium whitespace-nowrap ${QUIET}`}>
                {formatTime(plan.start_time)}
              </span>
            )}
          </span>
        );
      })}
      {more.length > 0 && (
        <span className={`font-semibold ${QUIET}`}>
          <Marked
            words={`and ${more.length} more`}
            mark={more.map((plan) => markOf(plan, facts)).find(Boolean)}
          />
        </span>
      )}
    </span>
  );
}

/** A plan of an unfolded day, with everything the day's line left out. */
function PlanRow({
  plan,
  day,
  facts,
}: {
  plan: Activity;
  day: string;
  facts: Facts;
}) {
  const isMaybe = plan.status === "idea";
  const isLeaving = isStay(plan) && plan.day !== day;
  const says = rowWords(plan, isLeaving);
  return (
    <OpenPlan id={plan.id} className={`${LINE} ${TAP} min-h-12 py-1.5`}>
      <PlanImage
        planId={plan.id}
        drawing={planObject(plan)}
        className={cn("mx-auto size-9", isMaybe && "opacity-60")}
      />
      <span className="min-w-0">
        <span
          className={cn(
            "as-typed block text-base leading-5.25 font-bold break-words",
            isMaybe && `font-semibold ${QUIET}`,
          )}
        >
          <Marked words={plan.title} mark={markOf(plan, facts)} />
        </span>
        <span
          className={`as-typed block text-[0.9375rem] leading-5 font-medium break-words ${QUIET}`}
        >
          <Goers plan={plan} people={facts.people} className="mr-1.5" />
          {says}
        </span>
      </span>
      <ChevronRight className="mr-1 size-4.5 opacity-55" aria-hidden />
    </OpenPlan>
  );
}

/** "Maybe, 7:30 PM until 9 PM, Harbor Grill, booked". */
function rowWords(plan: Activity, isLeaving: boolean): string {
  const booked = plan.status === "booked" && "booked";
  if (isStay(plan)) {
    const at = isLeaving ? plan.end_time : plan.start_time;
    const words = isLeaving ? "Check out" : "Check in";
    return [`${words}${at ? ` ${formatTime(at)}` : ""}`, booked]
      .filter(Boolean)
      .join(", ");
  }
  const { where, when } = detailOf(plan, true);
  const words = [
    plan.status === "idea" && "maybe",
    when ?? partOfDay(plan)?.toLowerCase(),
    where,
    booked,
  ]
    .filter(Boolean)
    .join(", ");
  return words && words[0].toUpperCase() + words.slice(1);
}
