"use client";

import Image from "next/image";
import { directionsLink } from "@/features/itinerary/maps";
import { placeToSleep } from "@/features/pictures/place-to-sleep";
import { wayWords } from "@/features/travel/timing";
import { wayBackTitle } from "@/features/travel/way-back-title";
import type { Activity } from "@/lib/database.types";
import { EditRow, Go } from "./parts";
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
  const { to, mode, directions } = back.way;
  const words = wayBackTitle(plan, to);
  const far = wayWords(back.way);
  return (
    <EditRow
      picture={
        <Image
          src={placeToSleep({ title: to.name })}
          alt=""
          unoptimized
          className="size-[25px] object-contain"
        />
      }
      title={`Way ${inside(words)}`}
      detail={far && far[0].toUpperCase() + far.slice(1)}
      aside={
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
      }
    />
  );
}

/** "Back to Pine Lodge" in the middle of a line. */
const inside = (words: string) => words[0].toLowerCase() + words.slice(1);
