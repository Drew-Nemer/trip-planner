"use client";

import {
  ChevronDown,
  ClipboardPaste,
  Ticket as TicketIcon,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { Empty } from "@/components/empty";
import { type Now, useNow } from "@/components/use-now";
import { useStartAdding } from "@/features/add-plan/adding";
import { CheckAgain, CheckFirst } from "@/features/gmail/gmail-ways";
import { useSkipped } from "@/features/next-step/skipped";
import type { Stamp } from "@/lib/clock";
import { formatMonthDay, formatWeekday } from "@/lib/dates";
import { BookingHost } from "./booking-host";
import { BookingTicket, type Ticket } from "./booking-ticket";
import {
  type BookingKind,
  type Entry,
  type Gap,
  isBooking,
  listBookings,
  type Only,
} from "./bookings";
import { NoPlanRow, NotBookedRow } from "./gap-row";
import { NothingBooked } from "./nothing-booked";

type Facts = {
  spaceKey: string;
  tripId: string;
  now: Now | null;
  /** Every plan shown here with what its ticket shows, by its id. */
  tickets: Map<string, Ticket>;
  /** Whether the ways there and home can be put away as needing no ticket. */
  canSkip: boolean;
};

type Shown = {
  gaps: Gap[];
  /** The ways and the beds the trip has no plan for yet. */
  frame: Gap[];
  only: Only | null;
  /** The address of the list with nothing left out. */
  everything: string;
  /** Whether "Check my Gmail" is set up. */
  canReadMail: boolean;
};

/** The one thing to do on a page with no tickets yet. */
const MAIN =
  "press flex min-h-14.5 w-full max-w-85.5 cursor-pointer items-center justify-center gap-2.5 rounded-[19px] bg-foreground px-7.5 text-lg font-extrabold text-background shadow-[0_10px_18px_-8px_rgb(44_40_60/0.5)] md:w-auto";

/** A way to bring in one more, above the tickets that are there. */
const WAY =
  "press flex min-h-12 flex-1 cursor-pointer items-center gap-2.5 rounded-2xl border border-white/80 bg-white/75 px-3.5 py-1.5 text-left text-[15px]/4.5 font-extrabold text-[#2c2a7d] backdrop-blur-sm hover:bg-white/90";

/** The bookings of a trip, each of which opens over the list. */
export function BookingsList({
  spaceKey,
  tripId,
  tickets,
  nowOnServer,
  ...shown
}: Omit<Facts, "now" | "tickets" | "canSkip"> &
  Shown & {
    /** What is booked, and what a gap in `gaps` is about. */
    tickets: Ticket[];
    nowOnServer: Stamp | null;
  }) {
  const now = useNow(nowOnServer);
  const byPlan = new Map(tickets.map((ticket) => [ticket.plan.id, ticket]));
  return (
    <BookingHost tickets={tickets} spaceKey={spaceKey} now={now}>
      <Listed known={{ spaceKey, tripId, now, tickets: byPlan }} {...shown} />
    </BookingHost>
  );
}

/**
 * Everything booked, in the order it is needed, with what still isn't in its
 * place between, dashed. What is over folds away.
 */
function Listed({
  known,
  gaps,
  frame,
  only,
  everything,
  canReadMail,
}: Shown & { known: Omit<Facts, "canSkip"> }) {
  const { now, spaceKey, tripId } = known;
  const [opened, setOpened] = useState(false);
  const skipped = useSkipped(tripId);
  const booked = [...known.tickets.values()]
    .map(({ plan }) => plan)
    .filter(isBooking);
  const facts: Facts = { ...known, canSkip: booked.length > 0 };
  // One kind at a time shows what its button counted.
  const missing = only
    ? gaps
    : [...gaps, ...frame.filter(({ key }) => !skipped.includes(key))];
  const { days, earlier, counts } = listBookings(booked, missing, now, only);

  if (booked.length === 0 && !only) {
    return (
      <NothingBooked
        ways={
          canReadMail ? (
            <>
              <CheckFirst
                spaceKey={spaceKey}
                tripId={tripId}
                className={MAIN}
              />
              <PasteBooking className="press flex min-h-11 cursor-pointer items-center gap-2 px-4 text-[15px] font-bold" />
            </>
          ) : (
            <PasteBooking className={MAIN} />
          )
        }
      >
        {days.length > 0 ? <Days days={days} facts={facts} /> : null}
      </NothingBooked>
    );
  }
  if (days.length === 0 && earlier.length === 0) {
    return (
      <Paper>
        <Empty
          icon={TicketIcon}
          title={
            only === "missing"
              ? "Nothing left to book"
              : `No ${NONE[only as BookingKind]} yet`
          }
          action={
            <Link href={everything} replace className="plan-link min-h-11">
              Show all {counts.all}
            </Link>
          }
        />
      </Paper>
    );
  }

  // Once all of it is behind them there is nothing to fold it away from.
  const shows = opened || days.length === 0;
  const past = earlier.map((plan): (typeof days)[number] => ({
    day: plan.day,
    entries: [{ type: "booking", plan }],
  }));
  return (
    <div className="space-y-3">
      {days.length > 0 && (
        <div className="flex gap-2 md:ml-23 md:max-w-88.5">
          {canReadMail && (
            <CheckAgain spaceKey={spaceKey} tripId={tripId} className={WAY} />
          )}
          <PasteBooking className={WAY} />
        </div>
      )}
      <Days
        days={days}
        facts={facts}
        end={
          earlier.length > 0 &&
          days.length > 0 && (
            <button
              type="button"
              aria-expanded={opened}
              onClick={() => setOpened(!opened)}
              className="press flex min-h-11 cursor-pointer items-center gap-1.5 rounded-2xl border border-white/80 bg-white/75 px-4 text-[15px] font-bold backdrop-blur-sm"
            >
              {earlier.length} earlier
              <ChevronDown
                className={`size-4 transition-transform motion-reduce:transition-none ${opened ? "rotate-180" : ""}`}
                aria-hidden
              />
            </button>
          )
        }
      />
      {shows && past.length > 0 && <Days days={joined(past)} facts={facts} />}
    </div>
  );
}

/** Days in a row that are the same one become one. */
function joined(days: ReturnType<typeof listBookings>["days"]) {
  const out: typeof days = [];
  for (const { day, entries } of days) {
    const last = out.at(-1);
    if (last?.day === day) last.entries.push(...entries);
    else out.push({ day, entries: [...entries] });
  }
  return out;
}

const NONE = {
  travel: "travel",
  stays: "stays",
  food: "tables",
  activities: "activities",
} satisfies Record<BookingKind, string>;

const TICKETS =
  "grid grid-cols-[minmax(0,1fr)] items-start gap-2 md:grid-cols-[repeat(2,minmax(0,22.125rem))] md:gap-x-3";

function Days({
  days,
  facts,
  end,
}: {
  days: ReturnType<typeof listBookings>["days"];
  facts: Facts;
  /** Comes after the last one. */
  end?: ReactNode;
}) {
  return (
    <ol className="space-y-3 lg:space-y-4.5">
      {days.map(({ day, entries }, index) => (
        <li
          key={day}
          className="grid grid-cols-[3.5625rem_minmax(0,1fr)] md:grid-cols-[5.75rem_minmax(0,1fr)]"
        >
          <DayName day={day} today={facts.now?.today ?? null} />
          <ul className={TICKETS}>
            {entries.map((entry) => (
              <li
                key={entry.type === "gap" ? entry.gap.key : entry.plan.id}
                className={entry.type === "booking" ? "h-full" : ""}
              >
                <EntryRow entry={entry} facts={facts} />
              </li>
            ))}
            {end && index === days.length - 1 && (
              <li className="self-center">{end}</li>
            )}
          </ul>
        </li>
      ))}
    </ol>
  );
}

function EntryRow({ entry, facts }: { entry: Entry; facts: Facts }) {
  const { spaceKey, tripId, now, tickets, canSkip } = facts;
  if (entry.type === "booking") {
    const ticket = tickets.get(entry.plan.id);
    if (!ticket) return null;
    return <BookingTicket ticket={ticket} now={now} />;
  }
  const { gap } = entry;
  if (gap.planId) {
    return (
      <NotBookedRow
        gap={gap}
        planId={gap.planId}
        spaceKey={spaceKey}
        tripId={tripId}
      />
    );
  }
  return (
    <NoPlanRow
      gap={gap}
      tripId={tripId}
      canSkip={canSkip && gap.kind === "travel"}
    />
  );
}

/** The day, said once beside everything that is on it. */
function DayName({ day, today }: { day: string; today: string | null }) {
  const name = formatWeekday(day);
  const isToday = day === today;
  return (
    <h2 className={`as-typed pt-1.5 ${isToday ? "text-brand" : ""}`}>
      <span className="block font-display text-2xl leading-7">
        <span aria-hidden>{name.slice(0, 3)}</span>
        <span className="sr-only">{name}</span>
      </span>
      <span className="block text-[12.5px] leading-4 font-extrabold whitespace-nowrap">
        {isToday ? "Today" : formatMonthDay(day)}
      </span>
    </h2>
  );
}

/** A sheet of the same paper, for words that would be lost on the scenery. */
function Paper({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto mb-4 max-w-md rounded-[17px] bg-[#fdf6e6] shadow-[0_7px_9px_rgb(44_40_60/0.26)]">
      {children}
    </div>
  );
}

/** Turns the confirmation she copied into a ticket, in the add panel. */
function PasteBooking({ className }: { className: string }) {
  const startAdding = useStartAdding();
  return (
    <button
      type="button"
      data-tour="bookings-paste"
      aria-haspopup="dialog"
      onClick={() => startAdding({ adds: "plan", paste: true })}
      className={className}
    >
      <ClipboardPaste className="size-4.5 shrink-0" aria-hidden />
      Paste a confirmation
    </button>
  );
}
