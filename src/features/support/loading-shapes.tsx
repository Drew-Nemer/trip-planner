"use client";

import { usePathname } from "next/navigation";
import cafe from "@/features/pictures/buildings/cafe.webp";
import house from "@/features/pictures/buildings/house.webp";
import viewpoint from "@/features/pictures/buildings/viewpoint.webp";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { useSeenTrip } from "./seen-trip";
import { OutlineMark } from "./underway";

const BLOCK = "rounded bg-line";
const ROWS = ["first", "second"];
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

/** The outline of whichever of the trip's reading pages is on its way. */
export function TripPageShape() {
  const area = usePathname().split("/")[5];
  return (
    <div className="animate-pulse">
      {area === "schedule" ? <CalendarShape /> : <CardsShape />}
    </div>
  );
}

/** The list of trips on its way: the next one large, the others a line each. */
export function TripListShape() {
  return (
    <div className="animate-pulse">
      <OutlineMark />
      <div className="card p-5">
        <div className="flex justify-between gap-3">
          <div className={`h-9 w-3/5 ${BLOCK}`} />
          <div className="h-7 w-20 rounded-full bg-line/70" />
        </div>
        <div className={`mt-3 h-4 w-2/5 ${BLOCK}`} />
        <div className="mt-2 h-4 w-1/3 rounded bg-line/70" />
        <div className="mt-6 h-1.5 rounded-full bg-line" />
      </div>
      {ROWS.map((row) => (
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

/** Where the first places usually stand, as shares of the screen. */
const PLACES = [
  { of: viewpoint, className: "top-[45%] left-[64%] w-21" },
  { of: house, className: "top-[51%] left-[17%] w-27" },
  { of: cafe, className: "top-[63%] left-[53%] w-30" },
  { of: house, className: "top-[56%] left-[74%] w-30 max-md:hidden" },
  { of: viewpoint, className: "top-[70%] left-[32%] w-27 max-md:hidden" },
];

/**
 * The trip as a path on its way: its own scenery, as last seen here, with
 * the white shapes of the places and of their names.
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
      {PLACES.map(({ of, className }) => (
        <div
          key={className}
          // White on snow needs an edge.
          className={`absolute drop-shadow-[0_2px_5px_rgb(40_60_90/0.2)] ${className}`}
        >
          <div
            className="bg-white/72"
            style={{
              aspectRatio: `${of.width} / ${of.height}`,
              mask: `url(${of.src}) center / contain no-repeat`,
            }}
          />
          <div className="-mx-2 mt-1 h-8.5 rounded-xl bg-white/80" />
        </div>
      ))}
    </div>
  );
}
