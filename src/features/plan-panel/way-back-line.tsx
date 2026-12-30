"use client";

import Image from "next/image";
import { directionsLink } from "@/features/itinerary/maps";
import { placeToSleep } from "@/features/pictures/place-to-sleep";
import { TRAVEL_MODES } from "@/features/travel/modes";
import { formatDrive } from "@/features/travel/timing";
import { wayBackTitle } from "@/features/travel/way-back-title";
import type { Activity } from "@/lib/database.types";
import { Go } from "./parts";
import type { PlanBack } from "./types";

/**
 * How far it is back to where they are staying. It only says so: "Back to the
 * lodge" at the foot of a plan would be taken for the way out of it. Its one
 * button opens the way in Maps.
 */
export function WayBackLine({
  plan,
  back,
  isToday,
}: {
  plan: Pick<Activity, "category">;
  back: PlanBack;
  /** On the day itself they set off from wherever they are. */
  isToday: boolean;
}) {
  const { to, mode, minutes, guess, directions } = back.way;
  const words = wayBackTitle(plan, to);
  return (
    <div className="mt-1.5 flex min-h-14 items-center gap-2.5">
      <Image
        src={placeToSleep({ title: to.name })}
        alt=""
        unoptimized
        className="-ml-0.5 size-[25px] shrink-0 object-contain"
      />
      <p className="min-w-0 flex-1 text-[15px] leading-[20px] font-semibold">
        <span className="as-typed line-clamp-2">Way {inside(words)}</span>
        {minutes !== null && (
          <span className="block text-[13px] leading-[17px] text-muted-foreground">
            {guess && "About "}
            {formatDrive(minutes)} {TRAVEL_MODES[mode].by}
          </span>
        )}
      </p>
      <Go
        href={
          isToday && to.findOnMap
            ? directionsLink(null, to.findOnMap, mode)
            : directions
        }
        label={`Directions: ${inside(words)}`}
      >
        Directions
      </Go>
    </div>
  );
}

/** "Back to Pine Lodge" in the middle of a line. */
const inside = (words: string) => words[0].toLowerCase() + words.slice(1);
