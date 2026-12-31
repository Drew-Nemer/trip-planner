"use client";

import { ChevronDown, MapPin } from "lucide-react";
import Image from "next/image";
import { LOOSE_TIMES, type LooseTime } from "@/features/itinerary/loose-time";
import { toClock } from "@/features/itinerary/slots";
import { OBJECTS } from "@/features/pictures/set";
import type { SuggestedPlace } from "@/features/places/suggest";
import {
  daysBetween,
  formatShortDay,
  formatTime,
  formatWeekday,
} from "@/lib/dates";
import { ChipSelect } from "./chip-select";
import {
  type Draft,
  KIND_NAMES,
  KINDS,
  type Kind,
  lengthWords,
  type Picks,
  type When,
} from "./draft";
import { whenWords } from "./words";

const NONE = "none";
const KIND_PICTURES: Record<Kind, typeof OBJECTS.plane> = {
  meal: OBJECTS.dinner,
  activity: OBJECTS.outing,
  travel: OBJECTS.car,
  stay: OBJECTS.stay,
};
/** Every quarter hour, from when a day starts to when the night ends. */
const CLOCK = Array.from({ length: 96 }, (_, at) => (300 + at * 15) % 1440);
const LENGTHS = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480, 600];
/** Longer than this and a weekday alone does not say which day. */
const WEEK = 7;

const sorted = (numbers: number[], one: number | null) =>
  one === null || numbers.includes(one)
    ? numbers
    : [...numbers, one].sort((a, b) => a - b);

/** "Saturday" on a short trip, "Sat, Jun 12" on a long one. */
export const dayWords = (day: string, days: string[]) =>
  days.length <= WEEK && days.includes(day)
    ? formatWeekday(day)
    : formatShortDay(day);

export function DayChip({
  day,
  days,
  none,
  onPick,
}: {
  day: string | null;
  days: string[];
  /** What no day is called, where that can be chosen. */
  none?: string;
  onPick: (day: string | null) => void;
}) {
  // A booking can be for a day outside the trip.
  const all = day && !days.includes(day) ? [day, ...days].sort() : days;
  return (
    <ChipSelect
      label="Day"
      says={day ? dayWords(day, days) : none}
      value={day ?? NONE}
      groups={[
        {
          choices: [
            ...all.map((one) => ({
              value: one,
              label: `${formatWeekday(one)}, ${formatShortDay(one).split(", ")[1]}`,
            })),
            ...(none ? [{ value: NONE, label: none }] : []),
          ],
        },
      ]}
      onPick={(value) => onPick(value === NONE ? null : value)}
    />
  );
}

/** What the time button's choice is called in its list. */
function choiceOf(when: When | null): string {
  if (when === null) return NONE;
  if ("at" in when) return String(when.at);
  return "part" in when ? when.part : when.by.says;
}

function whenFrom(value: string, was: When | null): When | null {
  if (value === NONE) return null;
  if (LOOSE_TIMES.some(({ key }) => key === value)) {
    return { part: value as LooseTime };
  }
  return /^\d+$/.test(value) ? { at: Number(value) } : was;
}

const hours = (minutes: number[]) =>
  minutes.map((one) => ({
    value: String(one),
    label: formatTime(toClock(one)),
  }));

/** An hour for a plan that has none yet. */
export const HourChip = ({ onPick }: { onPick: (at: number) => void }) => (
  <ChipSelect
    label="At an hour"
    says="At…"
    value={NONE}
    groups={[
      { choices: [{ value: NONE, label: "At…" }] },
      { choices: hours(CLOCK) },
    ]}
    onPick={(value) => value !== NONE && onPick(Number(value))}
  />
);

/** The time, or a part of the day, or neither. */
export function TimeChip({
  when,
  says,
  onPick,
}: {
  when: When | null;
  /** What it says, when that is more than the time: "8 to 10 AM". */
  says?: string;
  onPick: (when: When | null) => void;
}) {
  const at = when && "at" in when ? when.at : null;
  return (
    <ChipSelect
      label="Time"
      says={says ?? whenWords(when)}
      value={choiceOf(when)}
      groups={[
        {
          choices: [
            { value: NONE, label: "Any time" },
            ...(when && "by" in when
              ? [{ value: when.by.says, label: whenWords(when) }]
              : []),
            ...LOOSE_TIMES.map(({ key, label }) => ({ value: key, label })),
          ],
        },
        {
          label: "At",
          choices: hours(
            at === null || CLOCK.includes(at) ? CLOCK : [at, ...CLOCK],
          ),
        },
      ]}
      onPick={(value) => onPick(whenFrom(value, when))}
    />
  );
}

/** Day, time and how long, each a button that opens only itself. */
export function PlanChips({
  draft,
  days,
  isBooked,
  onPick,
}: {
  draft: Draft;
  days: string[];
  isBooked: boolean;
  onPick: (picks: Picks) => void;
}) {
  const { day, when, length, until, category } = draft;
  const at = when && "at" in when ? when.at : null;
  return (
    <>
      <DayChip
        day={day}
        days={days}
        none={isBooked && day ? undefined : "No day yet"}
        onPick={(picked) => onPick({ day: picked })}
      />
      {day !== null && (
        <TimeChip
          when={when}
          says={
            isBooked && at !== null && length
              ? fromTo(at, at + length)
              : undefined
          }
          onPick={(picked) => onPick({ when: picked })}
        />
      )}
      {at !== null && category !== "lodging" && !isBooked && (
        <ChipSelect
          label="How long"
          says={length === null ? "How long?" : undefined}
          value={length === null ? NONE : String(length)}
          groups={[
            {
              choices: [
                { value: NONE, label: "No end" },
                ...sorted(LENGTHS, length).map((minutes) => ({
                  value: String(minutes),
                  label: lengthWords(minutes),
                })),
              ],
            },
          ]}
          onPick={(value) =>
            onPick({ length: value === NONE ? null : Number(value) })
          }
        />
      )}
      {until !== null && day !== null && (
        <ChipSelect
          label="Until"
          says={nights(day, until)}
          value={until}
          groups={[
            {
              label: "Until",
              choices: [...new Set([...days, until])]
                .filter((one) => one > day)
                .sort()
                .map((one) => ({
                  value: one,
                  label: `${nights(day, one)}, until ${formatShortDay(one)}`,
                })),
            },
          ]}
          onPick={(value) => onPick({ until: value })}
        />
      )}
    </>
  );
}

/** Opens the places to pick from. Says "Where?" until there is one. */
export function PlaceChip({
  name,
  onOpen,
}: {
  name: string | null;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={name ? `Where: ${name}` : "Where?"}
      onClick={onOpen}
      className="press inline-flex h-11 max-w-60 cursor-pointer items-center gap-1.5 rounded-2xl border border-foreground/12 bg-glass-strong pr-2.5 pl-3.5 text-[0.95rem] font-bold whitespace-nowrap hover:border-foreground/30"
    >
      <span className="as-typed truncate">{name ?? "Where?"}</span>
      <ChevronDown className="size-4 shrink-0" strokeWidth={2.2} aria-hidden />
    </button>
  );
}

/**
 * "Where?" with an answer to it, in a dashed line because it is a guess: a
 * tap on the place takes it, and the arrow opens the others. It keeps its
 * size while it looks, so nothing moves when the place comes in.
 */
export function SuggestedPlaceChip({
  place,
  onTake,
  onOpen,
}: {
  /** Null while it looks. */
  place: SuggestedPlace | null;
  onTake: () => void;
  onOpen: () => void;
}) {
  return (
    <span className="inline-flex h-11 w-72 max-w-full items-stretch rounded-2xl border-[1.5px] border-foreground/35 border-dashed bg-glass-strong">
      {place ? (
        <button
          type="button"
          aria-label={`Is it at ${place.name}? ${place.detail}. Tap to set it`}
          onClick={onTake}
          className="press flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-l-2xl pl-3 text-left"
        >
          <MapPin className="size-5 shrink-0" strokeWidth={2} aria-hidden />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="as-typed block truncate text-[0.95rem] font-bold">
              {place.name}?
            </span>
            <span className="as-typed block truncate text-[0.8125rem] font-medium text-muted-foreground">
              {place.detail}
            </span>
          </span>
        </button>
      ) : (
        <span className="flex flex-1 items-center gap-2 pl-3 text-[0.95rem] font-medium text-muted-foreground">
          <MapPin className="size-5 shrink-0" strokeWidth={2} aria-hidden />
          Looking nearby…
        </span>
      )}
      <button
        type="button"
        aria-label="Another place"
        onClick={onOpen}
        className="press grid w-11 shrink-0 cursor-pointer place-items-center rounded-r-2xl"
      >
        <ChevronDown className="size-4" strokeWidth={2.2} aria-hidden />
      </button>
    </span>
  );
}

export function BookedChip() {
  return (
    <span className="inline-flex h-11 items-center rounded-2xl bg-[#d8efe8] px-3.5 text-[0.95rem] font-bold text-[#0f6b5c]">
      Booked
    </span>
  );
}

/** "8:10 to 11:35 AM", or "11:10 AM to 1:35 PM" across noon. */
export function fromTo(from: number, to: number) {
  const [start, end] = [from, to].map((at) => formatTime(toClock(at)));
  const [clock, half] = start.split(" ");
  return `${end.endsWith(half) ? clock : start} to ${end}`;
}

function nights(from: string, until: string) {
  const count = daysBetween(from, until);
  return count === 1 ? "1 night" : `${count} nights`;
}

/** The kinds of plan side by side, for when the words were read wrong. */
export function KindRow({
  kind,
  onPick,
}: {
  kind: Kind | null;
  onPick: (kind: Kind) => void;
}) {
  return (
    <fieldset className="grid grid-cols-4 gap-1.5">
      <legend className="sr-only">Kind of plan</legend>
      {KINDS.map((one) => (
        <button
          key={one}
          type="button"
          aria-pressed={one === kind}
          onClick={() => onPick(one)}
          className="press flex min-h-14 cursor-pointer flex-col items-center gap-0.5 rounded-2xl border border-foreground/12 bg-glass-strong py-1.5 text-[0.8125rem] font-bold hover:border-foreground/30 aria-pressed:border-2 aria-pressed:border-foreground aria-pressed:bg-card"
        >
          <Image
            src={KIND_PICTURES[one]}
            alt=""
            unoptimized
            className="size-8 object-contain"
          />
          {KIND_NAMES[one]}
        </button>
      ))}
    </fieldset>
  );
}
