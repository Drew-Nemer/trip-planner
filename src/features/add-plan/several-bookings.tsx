"use client";

import { Undo2, X } from "lucide-react";
import Image from "next/image";
import { Fragment, useState, useTransition } from "react";
import { saved } from "@/components/save-failed";
import { TicketPaper } from "@/features/bookings/ticket-paper";
import type { Found, ToSave } from "@/features/confirmations/again";
import { planObject } from "@/features/plan-panel/track";
import { formatShortDay, formatTime } from "@/lib/dates";
import { bookedDraft, bookingFrom, picksFrom } from "./booking";
import type { Draft, Picks } from "./draft";
import { ItsPlan } from "./its-plan";
import { fromTo, PlanChips } from "./plan-chips";
import type { OnSending } from "./still-saving";
import { whenWords } from "./words";

const INK = "text-[#1b1a22]";
const SOFT_INK = "text-[#4d4857]";

type Row = {
  read: Found;
  picks: Picks;
  draft: Draft;
  isLeftOut: boolean;
  /** She said it is for the plan it may be for. */
  isIt: boolean;
};

/** On another day it is not for the plan of the day that was read. */
const itsPlan = ({ read, draft }: Row): Pick<Found, "fills" | "maybe"> =>
  draft.day === read.day ? read : {};
const ontoIn = (row: Row) => (row.isIt ? itsPlan(row).maybe?.id : undefined);

/** "Fri, Feb 5," "11:30 AM to 8:25 PM", or "Fri, Feb 5" "to Sun, Feb 7". */
function whenOf({ day, when, length, until }: Draft): string[] {
  if (day === null) return [];
  const on = formatShortDay(day);
  if (until) return [on, `to ${formatShortDay(until)}`];
  if (when === null) return [on];
  return [
    `${on},`,
    "at" in when && length
      ? fromTo(when.at, when.at + length)
      : whenWords(when),
  ];
}

/** What has to be looked at before it can be added, or won't be seen after. */
function problemWith({ day }: Draft, days: string[]): string | null {
  if (day === null) return "No date found. Pick the day.";
  return days.includes(day) ? null : "Outside the trip’s days";
}

/** The button says what happens: new ones are added, moved ones changed. */
function saveWords(kept: Row[], all: number): string {
  const moved = kept.filter(({ read }) => read.was).length;
  const filled = kept.filter((row) => itsPlan(row).fills || ontoIn(row)).length;
  if (moved === 1 && kept.length === 1) return "Change the time";
  if (filled === 1 && kept.length === 1) return "Fill it in";
  if (moved > 0 || filled > 0) {
    return moved === kept.length
      ? `Change ${moved} times`
      : `Save all ${kept.length}`;
  }
  if (kept.length < all || all === 1) {
    return kept.length > 0 ? `Add ${kept.length}` : "Add";
  }
  return all === 2 ? "Add both" : `Add all ${all}`;
}

/**
 * Bookings read from a paste or from her mail, each a paper ticket, to look
 * over before they are added. A tap on one opens its day and time. One that
 * is left out stays where it is, so a second quick tap can't leave out the
 * next. One that is on the plan already shows the time it had.
 */
export function SeveralBookings({
  bookings,
  note,
  days,
  onSending,
  onAdd,
  onLeave,
}: {
  bookings: Found[];
  /** What to know before adding them, such as that they are cancelled. */
  note: string | null;
  days: string[];
  /** For a slow line, where the panel may be closed before they are saved. */
  onSending?: OnSending;
  onAdd: (plans: ToSave[]) => Promise<unknown>;
  /** Back to the line, once they are added or given up. */
  onLeave: () => void;
}) {
  const [rows, setRows] = useState<Row[]>(() =>
    bookings.map((read) => {
      const picks = { ...picksFrom(read, days[0]), day: read.day };
      return {
        read,
        picks,
        draft: bookedDraft(read, read.title, picks),
        isLeftOut: false,
        isIt: false,
      };
    }),
  );
  const [open, setOpen] = useState<number | null>(() => {
    const at = bookings.findIndex(({ day }) => day === null);
    return at < 0 ? null : at;
  });
  const [isSaving, startSaving] = useTransition();

  const kept = rows.filter(({ isLeftOut }) => !isLeftOut);
  const canAdd = kept.length > 0 && kept.every(({ draft }) => draft.day);

  const change = (at: number, to: (row: Row) => Partial<Row>) =>
    setRows(rows.map((row, i) => (i === at ? { ...row, ...to(row) } : row)));
  const pick = (at: number, next: Picks) =>
    change(at, ({ read, picks: before }) => {
      const picks = { ...before, ...next };
      return { picks, draft: bookedDraft(read, read.title, picks) };
    });

  return (
    <>
      <div className="flex shrink-0 items-start justify-between gap-3 pt-1 pl-1.5">
        <div className="min-w-0">
          <h2 className="as-typed font-display text-2xl leading-8 italic">
            {kept.length} {kept.length === 1 ? "booking" : "bookings"}
          </h2>
          <p className="as-typed text-sm font-semibold text-muted-foreground">
            {bookings.some(({ was }) => !was)
              ? "Tap one to change it"
              : "On your plan already, at another time"}
          </p>
        </div>
        <button
          type="button"
          aria-label="Back, without adding them"
          onClick={onLeave}
          className="press grid size-11 shrink-0 cursor-pointer place-items-center rounded-2xl bg-secondary"
        >
          <X className="size-5" strokeWidth={2.2} aria-hidden />
        </button>
      </div>
      {note && (
        <p role="alert" className="as-typed px-1.5 text-sm text-clay">
          {note}
        </p>
      )}
      <ul className="flex flex-col gap-2.5 pb-1">
        {rows.map((row, at) => {
          const { read, draft, isLeftOut, isIt } = row;
          const goesOn = itsPlan(row);
          const problem = isLeftOut ? null : problemWith(draft, days);
          const isOpen = open === at && !isLeftOut;
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: two can read the same, and none ever moves
            <li key={at}>
              <TicketPaper
                className="min-h-18.5 [--stub:3.25rem] lg:[--stub:3.25rem]"
                stub={
                  <button
                    type="button"
                    aria-label={`${isLeftOut ? "Put back" : "Leave out"} ${draft.title}`}
                    onClick={() =>
                      change(at, () => ({ isLeftOut: !isLeftOut }))
                    }
                    className={`absolute inset-x-0 -inset-y-3 grid cursor-pointer place-items-center rounded-r-[17px] ${SOFT_INK}`}
                  >
                    {isLeftOut ? (
                      <Undo2 className="size-5" strokeWidth={2.2} aria-hidden />
                    ) : (
                      <X className="size-5" strokeWidth={2.2} aria-hidden />
                    )}
                  </button>
                }
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  // A new time for a booking of hers is the seller's to say.
                  disabled={isLeftOut || Boolean(read.was)}
                  onClick={() => setOpen(isOpen ? null : at)}
                  className="relative flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-l-[17px] py-2 pr-2 pl-2.5 text-left disabled:cursor-default"
                >
                  <Image
                    src={planObject({
                      ...draft,
                      travel_mode: draft.travelMode,
                    })}
                    alt=""
                    unoptimized
                    className={`size-14 shrink-0 object-contain ${isLeftOut ? "opacity-40 grayscale" : ""}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={`as-typed block text-[1.0625rem] leading-5.5 font-bold wrap-anywhere ${isLeftOut ? `line-through ${SOFT_INK}` : INK}`}
                    >
                      {draft.title}
                    </span>
                    <span
                      className={`as-typed block text-sm leading-5 font-semibold ${SOFT_INK}`}
                    >
                      {isLeftOut
                        ? "Left out"
                        : whenOf(draft).map((part) => (
                            <Fragment key={part}>
                              <span className="whitespace-nowrap">
                                {part}
                              </span>{" "}
                            </Fragment>
                          ))}
                      {!isLeftOut && read.was && (
                        <span className="whitespace-nowrap">
                          (was {formatTime(read.was)})
                        </span>
                      )}
                    </span>
                    {!isLeftOut && read.confirmation && (
                      <span
                        className={`as-typed block text-sm leading-5 font-semibold wrap-anywhere ${SOFT_INK}`}
                      >
                        Code{" "}
                        <span className="font-mono">{read.confirmation}</span>
                      </span>
                    )}
                    {problem && (
                      <span className="as-typed block text-sm leading-5 font-semibold text-[#a3260f]">
                        {problem}
                      </span>
                    )}
                  </span>
                </button>
              </TicketPaper>
              {!isLeftOut && (goesOn.fills || goesOn.maybe) && (
                <div className="pt-2">
                  <ItsPlan
                    found={goesOn}
                    isIt={isIt}
                    onSay={(next) => change(at, () => ({ isIt: next }))}
                  />
                </div>
              )}
              {isOpen && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  <PlanChips
                    draft={draft}
                    days={days}
                    isBooked
                    onPick={(next) => pick(at, next)}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        disabled={isSaving || !canAdd}
        onClick={() =>
          startSaving(async () => {
            const end = onSending?.(
              kept.length === 1 ? "that booking" : `${kept.length} bookings`,
            );
            const worked = await saved(() =>
              onAdd(
                kept.map((row) => ({
                  ...bookingFrom(row.read, row.draft),
                  onto: ontoIn(row),
                })),
              ),
            );
            end?.(worked);
            if (worked) onLeave();
          })
        }
        className="press sticky bottom-(--stick,0rem) min-h-13 shrink-0 cursor-pointer rounded-[1.1875rem] bg-primary font-bold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-60"
      >
        {isSaving ? "Adding…" : saveWords(kept, rows.length)}
      </button>
    </>
  );
}
