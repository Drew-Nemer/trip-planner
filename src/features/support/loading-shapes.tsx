"use client";

import { usePathname } from "next/navigation";
import { frost } from "@/components/kit/day/frost";
import { TicketPaper } from "@/features/bookings/ticket-paper";
import cafe from "@/features/pictures/buildings/cafe.webp";
import house from "@/features/pictures/buildings/house.webp";
import viewpoint from "@/features/pictures/buildings/viewpoint.webp";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import trips from "@/features/trips/trip-pictures.module.css";
import { useSeenTrip } from "./seen-trip";

const BLOCK = "rounded bg-line";
const COLUMNS = ["one", "two", "three"];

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

/** The to-dos on their way: the trip's scenery, and the panel they stand on. */
function TodosShape() {
  const seen = useSeenTrip(usePathname().split("/")[4]);
  return (
    <>
      {seen?.scene && (
        <SceneryPicture
          scene={seen.scene}
          className="scene-arrives fixed inset-0 -z-1 h-lvh w-full"
        />
      )}
      <div className={`${frost("open")} h-39 max-w-2xl rounded-3xl`} />
    </>
  );
}

/** The outline of whichever of the trip's reading pages is on its way. */
export function TripPageShape() {
  const area = usePathname().split("/")[5];
  if (area === "todos") return <TodosShape />;
  return (
    <div className="animate-pulse">
      {area === "schedule" ? <CalendarShape /> : <CardsShape />}
    </div>
  );
}

/** Your trips on their way: a piece of sky and snow for each, and its name. */
export function TripListShape() {
  return (
    <div className={trips.trips} aria-hidden>
      {COLUMNS.map((column) => (
        <div key={column} className={trips.trip}>
          <div className="absolute inset-0 bg-linear-to-b from-[#cfe0ea] to-[#eef3f7]" />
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

/**
 * The road as it usually runs, as shares of the screen: along a row, round
 * the edge and back along the next. A phone has a row for each day.
 */
const ROADS = [
  {
    className: "stroke-18 md:hidden",
    d: "M-5 83H84Q93 83 93 79V66Q93 62 84 62H16Q7 62 7 58V45Q7 41 16 41H84Q93 41 93 37V29",
  },
  {
    className: "stroke-24 max-md:hidden",
    d: "M100 83H8Q3 83 3 76V62Q3 55 8 55H91Q96 55 96 48V31",
  },
];

/** What usually stands along it, with its doorstep on the road. */
const PLACES = [
  { of: cafe, className: "bottom-[60%] left-[20%] w-18 md:hidden" },
  { of: viewpoint, className: "bottom-[60%] left-[58%] w-15 md:hidden" },
  { of: house, className: "bottom-[39%] left-[24%] w-17 md:hidden" },
  { of: cafe, className: "bottom-[39%] left-[60%] w-18 md:hidden" },
  { of: viewpoint, className: "bottom-[18%] left-[22%] w-15 md:hidden" },
  { of: house, className: "bottom-[18%] left-[58%] w-17 md:hidden" },
  { of: cafe, className: "bottom-[46%] left-[22%] w-25 max-md:hidden" },
  { of: house, className: "bottom-[46%] left-[44%] w-23 max-md:hidden" },
  { of: viewpoint, className: "bottom-[46%] left-[66%] w-21 max-md:hidden" },
  { of: house, className: "bottom-[18%] left-[16%] w-25 max-md:hidden" },
  { of: viewpoint, className: "bottom-[18%] left-[38%] w-23 max-md:hidden" },
  { of: cafe, className: "bottom-[18%] left-[60%] w-27 max-md:hidden" },
];

/**
 * The trip as a path on its way: its own scenery, as last seen here, with
 * the white shapes of the road and of the places along it.
 */
export function PathShape() {
  const seen = useSeenTrip(usePathname().split("/")[4]);
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      {seen?.scene && (
        <SceneryPicture
          scene={seen.scene}
          className="scene-arrives absolute inset-0 size-full"
        />
      )}
      {/* White on snow needs an edge. */}
      <div className="absolute inset-0 drop-shadow-[0_2px_4px_rgb(40_60_90/0.22)]">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full fill-none stroke-white/80"
        >
          {ROADS.map(({ d, className }) => (
            <path
              key={d}
              d={d}
              vectorEffect="non-scaling-stroke"
              className={className}
            />
          ))}
        </svg>
        {PLACES.map(({ of, className }) => (
          <div
            key={className}
            className={`absolute bg-white/80 ${className}`}
            style={{
              aspectRatio: `${of.width} / ${of.height}`,
              mask: `url(${of.src}) center / contain no-repeat`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
