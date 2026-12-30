"use client";

import { usePathname } from "next/navigation";
import { frost } from "@/components/kit/day/frost";
import { TicketPaper } from "@/features/bookings/ticket-paper";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { SUMMARY_PLACE, SUMMARY_SHEET } from "@/features/summary/sheet";
import { TODO_COLUMN } from "@/features/todos/column";
import trips from "@/features/trips/trip-pictures.module.css";
import { useSeenTrip } from "./seen-trip";
import { OutlineMark } from "./underway";

const BLOCK = "rounded bg-line";
/** Where the scenery goes, for a trip this device has not seen yet. */
const SKY = "bg-linear-to-b from-[#cfe0ea] to-[#eef3f7]";
const COLUMNS = ["one", "two", "three"];

/** The to-dos on their way: the trip's scenery, and the panel they stand on. */
export function TodosShape() {
  const seen = useSeenTrip(usePathname().split("/")[4]);
  return (
    <>
      <div className={`fixed inset-0 -z-1 h-lvh ${SKY}`}>
        {seen?.scene && (
          <SceneryPicture
            scene={seen.scene}
            className="scene-arrives size-full"
          />
        )}
      </div>
      <div className={TODO_COLUMN}>
        <div className={`${frost("open")} h-39 rounded-3xl`} />
      </div>
    </>
  );
}

/** The outline of whichever of the trip's reading pages is on its way. */
export function TripPageShape() {
  return (
    <div className="animate-pulse space-y-3">
      <div className="h-20 rounded-2xl bg-line/70" />
      <div className="h-20 rounded-2xl bg-line/70" />
    </div>
  );
}

/** Until the address is known: a strip under the sky, as every page has. */
export function AnyPageShape() {
  return (
    <main className="flex-1">
      <OutlineMark />
      <div className={`fixed inset-0 -z-1 h-lvh ${SKY}`} />
      <div className="glass fixed inset-x-2.5 top-[calc(0.625rem+var(--safe-top))] h-14 rounded-[1.25rem] lg:inset-x-3 lg:top-[calc(0.75rem+var(--safe-top))] lg:h-15" />
    </main>
  );
}

/** Your trips on their way: a piece of sky and snow for each, and its name. */
export function TripListShape() {
  return (
    <div className={trips.trips} aria-hidden>
      <OutlineMark />
      {COLUMNS.map((column) => (
        <div key={column} className={trips.trip}>
          <div className={`absolute inset-0 ${SKY}`} />
          <div className={`${trips.words} animate-pulse`}>
            <div className="h-8 w-4/5 rounded-xl bg-white/80" />
            <div className="mt-2.5 h-4.5 w-1/2 rounded-lg bg-white/70" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Where the tickets usually lie: two days, with the next one the largest. */
const TICKETS = {
  today: ["min-h-37.5 md:row-span-2", "min-h-17.5", "min-h-17.5"],
  tomorrow: ["min-h-17.5"],
};

/** The bookings on their way: blank tickets on the trip's own scenery. */
export function BookingsShape() {
  const seen = useSeenTrip(usePathname().split("/")[4]);
  return (
    <div aria-hidden className="flex-1">
      <div className="fixed inset-0">
        {seen?.scene && (
          <SceneryPicture
            scene={seen.scene}
            className="scene-arrives size-full"
          />
        )}
        <div className="absolute inset-0 bg-linear-to-r from-white/75 via-white/40 to-white/20" />
      </div>
      <div className="relative animate-pulse space-y-3 pt-[calc(var(--frame-top)+0.75rem)] pr-2.5 pl-3.25 md:px-9 md:pt-[calc(var(--frame-top)+1.25rem)] lg:space-y-4.5">
        {Object.entries(TICKETS).map(([day, tickets]) => (
          <div
            key={day}
            className="grid grid-cols-[3.5625rem_minmax(0,1fr)] md:grid-cols-[5.75rem_minmax(0,1fr)]"
          >
            <div className={`mt-2.5 h-5 w-10 ${BLOCK}`} />
            <div className="grid grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-[repeat(2,minmax(0,22.125rem))] md:gap-x-3">
              {tickets.map((size, at) => (
                <TicketPaper
                  key={`${day}-${at + 1}`}
                  stub={null}
                  className={size}
                >
                  <span className="flex-1" />
                </TicketPaper>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The trip in a few lines on its way: the sheet they stand on. */
export function SummaryShape() {
  const seen = useSeenTrip(usePathname().split("/")[4]);
  return (
    <div aria-hidden className="flex-1">
      <div className="fixed inset-0">
        {seen?.scene && (
          <SceneryPicture
            scene={seen.scene}
            className="scene-arrives size-full"
          />
        )}
      </div>
      <div className={SUMMARY_PLACE}>
        <div className={SUMMARY_SHEET}>
          <div className="animate-pulse divide-y divide-foreground/12">
            {["there", "bed", "one", "two", "three", "home"].map((line) => (
              <div key={line} className="flex h-16 items-center gap-4 pl-2">
                <span className={`size-10 ${BLOCK}`} />
                <span className={`h-4.5 w-1/2 ${BLOCK}`} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The bars around every page of a trip, before the trip itself is read. */
export function FrameShape() {
  return (
    <div aria-hidden>
      <div className="tab-bar z-20 md:hidden">
        <div className="h-11.5" />
      </div>
      <div className="glass fixed inset-x-3 top-[calc(0.75rem+var(--safe-top))] z-20 hidden h-15 rounded-[1.375rem] md:block" />
    </div>
  );
}
