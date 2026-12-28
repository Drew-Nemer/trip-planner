import Image from "next/image";
import birch from "@/features/pictures/textures/birch.webp";
import walnut from "@/features/pictures/textures/walnut.webp";
import { formatTime } from "@/lib/dates";
import type { TrackStop } from "./track";

const EDGE = {
  first: "items-start text-left",
  middle: "items-center text-center",
  last: "items-end text-right",
};

/**
 * A plan's times as a short stretch of the board: a path with a tile for
 * each, and the time and what it is for underneath.
 */
export function TimeTrack({ stops }: { stops: TrackStop[] }) {
  if (stops.length < 2) return null;
  return (
    <div>
      <div
        aria-hidden
        className="relative flex h-20 items-center justify-between rounded-[14px] bg-cover px-3.5 shadow-[inset_0_0_0_1px_rgb(61_41_29/0.12)]"
        style={{ backgroundImage: `url(${birch.src})` }}
      >
        <span
          className="absolute inset-x-0 top-1/2 flex h-8 -translate-y-1/2 items-center justify-evenly bg-cover shadow-[inset_0_2px_3px_rgb(30_18_10/0.45)]"
          style={{ backgroundImage: `url(${walnut.src})` }}
        >
          {/* The squares of the path, as many as fit the width. */}
          <span className="mx-1 h-[1.125rem] flex-1 bg-[repeating-linear-gradient(90deg,#f7f1e4_0_18px,transparent_18px_23px)] [mask:linear-gradient(#000,#000)]" />
        </span>
        {stops.map((stop) => (
          <span
            key={stop.label}
            className="relative grid size-[3.625rem] place-items-center rounded-xl bg-[#fbf7ee] shadow-[0_3px_0_#ddd3c1,0_8px_12px_-6px_rgb(43_33_26/0.6)]"
          >
            <Image
              src={stop.picture}
              alt=""
              unoptimized
              className="size-16 max-w-none object-contain"
            />
          </span>
        ))}
      </div>
      <ol className="mt-1.5 flex justify-between gap-2">
        {stops.map((stop, index) => (
          <li
            key={stop.label}
            className={`flex min-w-0 flex-1 flex-col ${
              index === 0
                ? EDGE.first
                : index === stops.length - 1
                  ? EDGE.last
                  : EDGE.middle
            }`}
          >
            <span className="font-bold leading-tight tabular-nums">
              {formatTime(stop.at)}
            </span>
            <span className="text-[13px] leading-snug text-muted-foreground">
              {stop.label}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
