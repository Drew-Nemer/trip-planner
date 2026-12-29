"use client";

import { usePathname } from "next/navigation";

const BLOCK = "rounded bg-line";
const DAYS = ["first", "second"];
const PLANS = ["morning", "noon", "evening"];
const COLUMNS = ["one", "two", "three"];

/** The day list on its way: a day, then plans with their time and picture. */
function DayListShape() {
  return (
    <div className="space-y-10">
      {DAYS.map((day) => (
        <div key={day}>
          <div className="flex items-baseline gap-2">
            <div className={`h-7 w-28 ${BLOCK}`} />
            <div className={`h-4 w-14 ${BLOCK}`} />
          </div>
          <div className="mt-5 space-y-6">
            {PLANS.map((plan) => (
              <div key={plan} className="flex gap-3">
                <div className={`h-4 w-12 shrink-0 ${BLOCK}`} />
                <div className="size-8 shrink-0 rounded-lg bg-line" />
                <div className="flex-1 space-y-2">
                  <div className={`h-5 w-2/3 ${BLOCK}`} />
                  <div className="h-4 w-2/5 rounded bg-line/70" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The calendar on its way: its days side by side, with a few plans in them. */
function CalendarShape() {
  return (
    <div className="grid grid-cols-3 gap-2 pl-10">
      {COLUMNS.map((column, at) => (
        <div key={column}>
          <div className={`h-7 w-16 ${BLOCK}`} />
          <div
            className="mt-6 h-20 rounded-xl bg-line"
            style={{ marginTop: `${1.5 + at * 2.5}rem` }}
          />
          <div className="mt-10 h-28 rounded-xl bg-line/70" />
          <div className="mt-6 h-16 rounded-xl bg-line/70" />
        </div>
      ))}
    </div>
  );
}

function CardsShape() {
  return (
    <div className="space-y-3">
      <div className="h-20 rounded-2xl bg-line/70" />
      <div className="h-20 rounded-2xl bg-line/70" />
    </div>
  );
}

/** The outline of whichever of the trip's reading pages is on its way. */
export function TripPageShape() {
  const area = usePathname().split("/")[5];
  return (
    <div className="animate-pulse">
      {area === undefined ? (
        <DayListShape />
      ) : area === "schedule" ? (
        <CalendarShape />
      ) : (
        <CardsShape />
      )}
    </div>
  );
}

/** The list of trips on its way: the next one large, the others a line each. */
export function TripListShape() {
  return (
    <div className="animate-pulse">
      <div className="card p-5">
        <div className="flex justify-between gap-3">
          <div className={`h-9 w-3/5 ${BLOCK}`} />
          <div className="h-7 w-20 rounded-full bg-line/70" />
        </div>
        <div className={`mt-3 h-4 w-2/5 ${BLOCK}`} />
        <div className="mt-2 h-4 w-1/3 rounded bg-line/70" />
        <div className="mt-6 h-1.5 rounded-full bg-line" />
      </div>
      {DAYS.map((row) => (
        <div
          key={row}
          className="flex min-h-16 items-center gap-3 border-b border-line px-1 py-3"
        >
          <div className="flex-1 space-y-2">
            <div className={`h-4 w-1/2 ${BLOCK}`} />
            <div className="h-3.5 w-2/3 rounded bg-line/70" />
          </div>
          <div className="h-6 w-16 rounded-full bg-line/70" />
        </div>
      ))}
    </div>
  );
}

/** The bars around every page of a trip, before the trip itself is read. */
export function FrameShape() {
  return (
    <div aria-hidden>
      <div className="tab-bar fixed inset-x-0 bottom-0 z-20 md:hidden">
        <div className="h-11" />
      </div>
      <div className="glass fixed inset-x-3 top-[calc(0.75rem+var(--safe-top))] z-20 hidden h-15 rounded-[1.375rem] md:block" />
    </div>
  );
}

const CARDS = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l"];

/** The trip as a path on its way: its cards, before the ground is known. */
export function PathShape() {
  return (
    <div className="grid animate-pulse grid-cols-3 justify-items-center gap-y-14 px-4 pt-[calc(var(--frame-top)+3.5rem)] md:grid-cols-6 md:px-10">
      {CARDS.map((card, at) => (
        <div
          key={card}
          className="h-24 w-18 rounded-xl bg-white/70 odd:translate-y-5 md:h-30 md:w-24"
          style={{ opacity: 1 - at * 0.06 }}
        />
      ))}
    </div>
  );
}
